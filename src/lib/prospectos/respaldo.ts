/*
 * Respaldo de los prospectos en una hoja de Google Sheets, en el Drive de Dirección (privada).
 *
 * - La hoja la crea el propio tablero (permiso drive.file: solo ve los archivos que él creó).
 * - Se actualizan las filas que cambiaron (columna "Último cambio") y se agregan las nuevas.
 * - NUNCA se borran filas: si la base se pierde, la hoja conserva todo y de ahí se restaura.
 * - Si el respaldo falla, el tablero sigue trabajando; se anota el error y la revisión de cada hora lo reintenta.
 */
import { google } from "@/lib/santiago/google";
import { comando, importar, leerTodos } from "./servidor";
import { ESTATUS, type Prospecto } from "./tipos";

const SHEETS = "https://sheets.googleapis.com/v4/spreadsheets";
const DRIVE = "https://www.googleapis.com/drive/v3/files";
const CLAVE = "prospectos:respaldo";
const CANDADO = "prospectos:respaldo:candado";
const PESTANA = "Prospectos";
const MARCA = { key: "solvera", value: "respaldo-prospectos" };

const nombreEstatus = (id: string) => ESTATUS.find((e) => e.id === id)?.nombre ?? id;
const idEstatus = (nombre: string) => ESTATUS.find((e) => e.nombre === nombre || e.id === nombre)?.id ?? "";

/** Columnas de la hoja, en orden. Las dos últimas (cambio e id) sirven para saber qué actualizar. */
const COLUMNAS: { titulo: string; campo: keyof Prospecto; ancho: number }[] = [
  { titulo: "Empresa", campo: "empresa", ancho: 220 },
  { titulo: "Estatus", campo: "estatus", ancho: 170 },
  { titulo: "Correos enviados (de 4)", campo: "paso", ancho: 110 },
  { titulo: "Primer correo", campo: "enviado", ancho: 100 },
  { titulo: "Último correo", campo: "ultimoEnvio", ancho: 100 },
  { titulo: "Respondió", campo: "respondio", ancho: 100 },
  { titulo: "Notas", campo: "notas", ancho: 260 },
  { titulo: "Giro", campo: "giro", ancho: 170 },
  { titulo: "Ciudad", campo: "ciudad", ancho: 120 },
  { titulo: "Correo", campo: "correo", ancho: 220 },
  { titulo: "Teléfono", campo: "telefono", ancho: 150 },
  { titulo: "Contacto", campo: "contacto", ancho: 150 },
  { titulo: "Sitio", campo: "sitio", ancho: 180 },
  { titulo: "Redes", campo: "redes", ancho: 180 },
  { titulo: "Por qué encaja", campo: "senal", ancho: 260 },
  { titulo: "Solución", campo: "solucion", ancho: 200 },
  { titulo: "Fuente", campo: "fuente", ancho: 200 },
  { titulo: "Encontrada", campo: "fecha", ancho: 100 },
  { titulo: "Versión del correo", campo: "variante", ancho: 80 },
  { titulo: "Hilo de Gmail", campo: "hilo", ancho: 120 },
  { titulo: "ID del mensaje", campo: "mensajeId", ancho: 120 },
  { titulo: "Último cambio", campo: "cambio", ancho: 160 },
  { titulo: "ID (no modificar)", campo: "id", ancho: 200 },
];
const letra = (i: number) => String.fromCharCode(65 + i);
const FIN = letra(COLUMNAS.length - 1);
const COL_CAMBIO = letra(COLUMNAS.length - 2);

const fila = (p: Prospecto) => COLUMNAS.map(({ campo }) => (campo === "estatus" ? nombreEstatus(p.estatus) : (p[campo] ?? "")));

export type EstadoRespaldo = { liga: string; ultimo: string; error: string };

export async function estadoRespaldo(): Promise<EstadoRespaldo> {
  const plano = ((await comando(["HGETALL", CLAVE])) ?? []) as string[];
  const m: Record<string, string> = {};
  for (let i = 0; i + 1 < plano.length; i += 2) m[plano[i]] = plano[i + 1];
  return { liga: m.hoja ? `https://docs.google.com/spreadsheets/d/${m.hoja}/edit` : "", ultimo: m.ultimo ?? "", error: m.error ?? "" };
}

/** Busca la hoja que creó este tablero. Funciona aunque se haya perdido la base. */
async function buscarHoja(): Promise<string> {
  const guardada = String((await comando(["HGET", CLAVE, "hoja"])) ?? "");
  if (guardada) {
    const f = await google(`${DRIVE}/${guardada}?fields=id,trashed`).catch(() => null);
    if (f?.id && !f.trashed) return guardada;
  }
  const q = `appProperties has { key='${MARCA.key}' and value='${MARCA.value}' } and trashed = false`;
  const r = await google(`${DRIVE}?${new URLSearchParams({ q, fields: "files(id)", orderBy: "createdTime" })}`);
  const id = String(r.files?.[0]?.id ?? "");
  if (id) await comando(["HSET", CLAVE, "hoja", id]);
  return id;
}

async function crearHoja(): Promise<string> {
  const n = COLUMNAS.length;
  const color = (hex: string) => ({ red: parseInt(hex.slice(1, 3), 16) / 255, green: parseInt(hex.slice(3, 5), 16) / 255, blue: parseInt(hex.slice(5, 7), 16) / 255 });
  const h = await google(SHEETS, {
    method: "POST",
    body: JSON.stringify({
      properties: { title: "Prospectos Solvera (respaldo automático)", locale: "es_MX", timeZone: "America/Mexico_City" },
      sheets: [{ properties: { sheetId: 0, title: PESTANA, gridProperties: { rowCount: 1000, columnCount: n, frozenRowCount: 1, frozenColumnCount: 1 } } }],
    }),
  });
  const id = String(h.spreadsheetId);
  await google(`${DRIVE}/${id}?fields=id`, { method: "PATCH", body: JSON.stringify({ appProperties: { [MARCA.key]: MARCA.value } }) });
  await google(`${SHEETS}/${id}/values/${PESTANA}!A1:${FIN}1?valueInputOption=RAW`, {
    method: "PUT",
    body: JSON.stringify({ values: [COLUMNAS.map((c) => c.titulo)] }),
  });
  await google(`${SHEETS}/${id}:batchUpdate`, {
    method: "POST",
    body: JSON.stringify({
      requests: [
        {
          repeatCell: {
            range: { sheetId: 0, startRowIndex: 0, endRowIndex: 1 },
            cell: { userEnteredFormat: { backgroundColor: color("#ff6a00"), wrapStrategy: "WRAP", textFormat: { bold: true, foregroundColor: color("#ffffff") } } },
            fields: "userEnteredFormat(backgroundColor,wrapStrategy,textFormat)",
          },
        },
        ...COLUMNAS.map((c, i) => ({
          updateDimensionProperties: { range: { sheetId: 0, dimension: "COLUMNS", startIndex: i, endIndex: i + 1 }, properties: { pixelSize: c.ancho }, fields: "pixelSize" },
        })),
        ...ESTATUS.map((e) => ({
          addConditionalFormatRule: {
            index: 0,
            rule: {
              ranges: [{ sheetId: 0, startRowIndex: 1, startColumnIndex: 1, endColumnIndex: 2 }],
              booleanRule: { condition: { type: "TEXT_EQ", values: [{ userEnteredValue: e.nombre }] }, format: { textFormat: { bold: true, foregroundColor: color(e.color) } } },
            },
          },
        })),
      ],
    }),
  });
  await comando(["HSET", CLAVE, "hoja", id]);
  return id;
}

async function leerColumnas(hoja: string) {
  const q = new URLSearchParams([
    ["ranges", `${PESTANA}!A1:${FIN}1`],
    ["ranges", `${PESTANA}!${COL_CAMBIO}2:${FIN}`],
  ]);
  const r = await google(`${SHEETS}/${hoja}/values:batchGet?${q}`);
  const titulos = (r.valueRanges?.[0]?.values?.[0] ?? []) as string[];
  if (COLUMNAS.some((c, i) => titulos[i] !== c.titulo)) {
    throw new Error("Las columnas de la hoja de respaldo cambiaron de lugar o de nombre. Déjalas como estaban para que se siga actualizando.");
  }
  return (r.valueRanges?.[1]?.values ?? []) as string[][];
}

async function sincronizar() {
  const hoja = (await buscarHoja()) || (await crearHoja());
  const [todos, filas] = [Object.values(await leerTodos()), await leerColumnas(hoja)];
  const enHoja = new Map<string, { n: number; cambio: string }>();
  filas.forEach(([cambio, id], i) => id && !enHoja.has(id) && enHoja.set(id, { n: i + 2, cambio: cambio ?? "" }));

  const nuevas: Prospecto[] = [];
  const cambiadas: { range: string; values: unknown[][] }[] = [];
  for (const p of todos) {
    const f = enHoja.get(p.id);
    if (!f) nuevas.push(p);
    else if (f.cambio !== p.cambio) cambiadas.push({ range: `${PESTANA}!A${f.n}:${FIN}${f.n}`, values: [fila(p)] });
  }
  for (let i = 0; i < cambiadas.length; i += 500) {
    await google(`${SHEETS}/${hoja}/values:batchUpdate`, { method: "POST", body: JSON.stringify({ valueInputOption: "RAW", data: cambiadas.slice(i, i + 500) }) });
  }
  nuevas.sort((a, b) => a.fecha.localeCompare(b.fecha));
  for (let i = 0; i < nuevas.length; i += 500) {
    await google(`${SHEETS}/${hoja}/values/${PESTANA}!A1:${FIN}1:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`, {
      method: "POST",
      body: JSON.stringify({ values: nuevas.slice(i, i + 500).map(fila) }),
    });
  }
  return { agregadas: nuevas.length, actualizadas: cambiadas.length };
}

/** Pasa a la hoja todo lo que cambió. Nunca lanza error, para no estorbar al tablero ni a los envíos. */
export async function respaldar(): Promise<{ ok: boolean; agregadas?: number; actualizadas?: number; error?: string }> {
  const yo = `${Date.now()}-${Math.random()}`;
  try {
    let mio = false;
    for (let i = 0; i < 8 && !mio; i++) {
      mio = (await comando(["SET", CANDADO, yo, "NX", "EX", 60])) === "OK";
      if (!mio) await new Promise((r) => setTimeout(r, 1500));
    }
    if (!mio) return { ok: false, error: "Hay otro respaldo en curso; el siguiente incluye este cambio." };
    try {
      const r = await sincronizar();
      await comando(["HSET", CLAVE, "ultimo", new Date().toISOString(), "error", ""]);
      return { ok: true, ...r };
    } finally {
      if ((await comando(["GET", CANDADO])) === yo) await comando(["DEL", CANDADO]);
    }
  } catch (e) {
    const error = e instanceof Error ? e.message : "No se pudo respaldar.";
    await comando(["HSET", CLAVE, "error", error.slice(0, 300)]).catch(() => {});
    return { ok: false, error };
  }
}

/** Regresa a la base lo que está en la hoja. Solo agrega lo que falta; no pisa lo que ya existe. */
export async function restaurarDesdeHoja() {
  const hoja = await buscarHoja();
  if (!hoja) throw new Error("No encontré la hoja de respaldo en el Drive de Dirección.");
  await leerColumnas(hoja); // revisa que las columnas estén en orden
  const r = await google(`${SHEETS}/${hoja}/values/${PESTANA}!A2:${FIN}`);
  const lista = ((r.values ?? []) as string[][]).map((v) => {
    const o: Record<string, unknown> = {};
    COLUMNAS.forEach((c, i) => (o[c.campo] = c.campo === "estatus" ? idEstatus(v[i] ?? "") : (v[i] ?? "")));
    return o;
  });
  let agregados = 0;
  for (let i = 0; i < lista.length; i += 500) agregados += (await importar(lista.slice(i, i + 500), true)).agregados;
  return { enHoja: lista.length, agregados };
}
