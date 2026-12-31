/*
 * Envío de la secuencia desde la cuenta de Dirección (Gmail) y revisión de respuestas.
 * Usa la misma conexión de Google del botón "Agendar Meet" (GOOGLE_AGENDA_TOKEN), con permiso de Gmail.
 *
 * Reglas:
 *  - Nada sale si en el tablero no se activaron los envíos (Dirección aprueba los textos).
 *  - Un correo por llamada; quien llama espera 2 a 4 minutos entre uno y otro.
 *  - Tope diario de correos nuevos (lo elige Dirección, máximo 20) y tope total con seguimientos (40).
 *  - Si alguien responde, rebota o pide baja, la secuencia se detiene.
 */
import { google, ORGANIZADOR } from "@/lib/santiago/google";
import { SITIO } from "@/lib/sitio";
import { armarCorreo, DIAS_PASO, giroDe, type Firma } from "./correo";
import { comando, guardar, guardarSiIgual, leerTodos, sigueIgual } from "./servidor";
import { cabecera, cabecerasEntrega, decidirEntrega, esAvisoEntrega, type GmailMeta } from "./rebotes";
import { VARIANTES, type Prospecto } from "./tipos";

const GMAIL = "https://gmail.googleapis.com/gmail/v1/users/me";
const CONFIG = "prospectos:config";
export const TOPE_TOTAL = 40;
export const MAX_NUEVOS = 20;

export type Config = { activo: boolean; firmaNombre: string; firmaPuesto: string; limiteNuevos: number };

export const hoyMx = () => new Date(Date.now() - 6 * 3600_000).toISOString().slice(0, 10);
const diasEntre = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);

export async function leerConfig(): Promise<Config> {
  const plano = ((await comando(["HGETALL", CONFIG])) ?? []) as string[];
  const m: Record<string, string> = {};
  for (let i = 0; i + 1 < plano.length; i += 2) m[plano[i]] = plano[i + 1];
  return {
    activo: m.activo === "si",
    firmaNombre: m.firmaNombre || "Charlie",
    firmaPuesto: m.firmaPuesto || "Dirección",
    limiteNuevos: Math.min(MAX_NUEVOS, Math.max(1, Number(m.limiteNuevos) || 10)),
  };
}

export async function guardarConfig(c: Partial<Config>) {
  const args: string[] = ["HSET", CONFIG];
  if (c.activo !== undefined) args.push("activo", c.activo ? "si" : "no");
  if (c.firmaNombre !== undefined) args.push("firmaNombre", String(c.firmaNombre).slice(0, 60));
  if (c.firmaPuesto !== undefined) args.push("firmaPuesto", String(c.firmaPuesto).slice(0, 60));
  if (c.limiteNuevos !== undefined) args.push("limiteNuevos", String(Math.min(MAX_NUEVOS, Math.max(1, Number(c.limiteNuevos) || 10))));
  if (args.length > 2) await comando(args);
}

export async function contadores() {
  const h = hoyMx();
  const [total, nuevos] = (await comando(["MGET", `prospectos:enviados:${h}`, `prospectos:nuevos:${h}`])) as (string | null)[];
  return { total: Number(total) || 0, nuevos: Number(nuevos) || 0 };
}

async function contar(nuevo: boolean) {
  const h = hoyMx();
  for (const k of [`prospectos:enviados:${h}`, ...(nuevo ? [`prospectos:nuevos:${h}`] : [])]) {
    await comando(["INCR", k]);
    await comando(["EXPIRE", k, 4 * 86400]);
  }
}

/** ¿La cuenta de Dirección ya dio permiso de Gmail? */
export async function gmailListo(): Promise<{ ok: boolean; error?: string }> {
  try {
    const d = await google(`${GMAIL}/profile`);
    return String(d.emailAddress ?? "").toLowerCase() === ORGANIZADOR ? { ok: true } : { ok: false, error: `Conectada otra cuenta (${d.emailAddress}).` };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Sin permiso de Gmail." };
  }
}

const b64 = (s: string) => Buffer.from(s, "utf8").toString("base64");
const encabezado = (s: string) => (/^[\x20-\x7e]*$/.test(s) ? s : `=?UTF-8?B?${b64(s)}?=`);

async function mandar(o: { para: string; asunto: string; cuerpo: string; nombre: string; hilo?: string; responderA?: string }) {
  const lineas = [
    `From: ${encabezado(o.nombre)} <${ORGANIZADOR}>`,
    `To: ${o.para}`,
    `Subject: ${encabezado(o.asunto)}`,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    `List-Unsubscribe: <mailto:${ORGANIZADOR}?subject=baja>`,
  ];
  if (o.responderA) lineas.push(`In-Reply-To: ${o.responderA}`, `References: ${o.responderA}`);
  const crudo = `${lineas.join("\r\n")}\r\n\r\n${b64(o.cuerpo).replace(/.{76}/g, "$&\r\n")}`;
  const enviado = await google(`${GMAIL}/messages/send`, {
    method: "POST",
    body: JSON.stringify({ raw: Buffer.from(crudo).toString("base64url"), ...(o.hilo ? { threadId: o.hilo } : {}) }),
  });
  let mensajeId = "";
  try {
    const m = await google(`${GMAIL}/messages/${enviado.id}?format=metadata&metadataHeaders=Message-ID`);
    mensajeId = (m.payload?.headers ?? []).find((h: { name: string }) => /^message-id$/i.test(h.name))?.value ?? "";
  } catch {}
  return { hilo: String(enviado.threadId ?? ""), mensajeId };
}

const firmaDe = (c: Config): Firma => ({ nombre: c.firmaNombre, puesto: c.firmaPuesto });

/** Manda a Dirección los 4 correos de ejemplo de un prospecto, para revisarlos antes de activar. */
export async function prueba(p: Prospecto, variante: string) {
  const c = await leerConfig();
  for (let paso = 1; paso <= 4; paso++) {
    const t = armarCorreo(p, paso, variante, firmaDe(c));
    await mandar({
      para: ORGANIZADOR,
      asunto: `[PRUEBA correo ${paso} de 4 · versión ${variante}] ${paso === 1 ? t.asunto : `Re: (seguimiento de ${p.empresa})`}`,
      cuerpo: `(Ejemplo: así le llegaría a ${p.empresa}${p.correo ? ` en ${p.correo}` : ""}.)\n\n${t.cuerpo}`,
      nombre: c.firmaNombre,
    });
  }
}

/** Revisa los hilos con correo enviado: si alguien respondió, rebotó o pidió baja, lo marca y detiene la secuencia. */
export type Respuesta = { empresa: string; ciudad: string; correo: string; estatus: string; de: string; texto: string };

const metadatos = new URLSearchParams([["format", "metadata"], ...cabecerasEntrega.map((h) => ["metadataHeaders", h])] as [string, string][]);
async function avisosRecientes(correo?: string): Promise<GmailMeta[]> {
  const q = `{from:mailer-daemon@googlemail.com from:mailer-daemon@gmail.com} newer_than:30d${correo ? ` "${correo}"` : ""}`;
  const lista = await google(`${GMAIL}/messages?${new URLSearchParams({ q, maxResults: "100" })}`);
  const resultados: GmailMeta[] = [];
  const items = (lista.messages ?? []) as { id: string }[];
  for (let i = 0; i < items.length; i += 10) {
    const ms = await Promise.all(items.slice(i, i + 10).map((x) => google(`${GMAIL}/messages/${x.id}?${metadatos}`)));
    resultados.push(...ms.filter(esAvisoEntrega));
  }
  return resultados;
}
async function mensajesHilo(p: Prospecto): Promise<GmailMeta[]> {
  const h = await google(`${GMAIL}/threads/${p.hilo}?${metadatos}`);
  return h.messages ?? [];
}
function resultado(p: Prospecto, mensajes: GmailMeta[], avisos: GmailMeta[]): { n: Prospecto; respuesta: Respuesta } | null {
  const ajenos = mensajes.filter((m) => !cabecera(m, "From").toLowerCase().includes(ORGANIZADOR) &&
    !/mailer-daemon|postmaster|mail delivery/i.test(cabecera(m, "From")));
  const de = ajenos.map((m) => cabecera(m, "From")).join(" ");
  const texto = ajenos.map((m) => m.snippet ?? "").join(" ").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
  const entrega = decidirEntrega([...mensajes, ...avisos], mensajes, p.correo, ORGANIZADOR, p.hilo);
  const n: Prospecto = { ...p, respondio: hoyMx(), cambio: new Date().toISOString() };
  if (ajenos.length && p.estatus !== "rebote") {
    if (/^\s*(baja|no me interesa|no gracias|remove|unsubscribe)/i.test(texto)) n.estatus = /baja|remove|unsubscribe/i.test(texto) ? "baja" : "no-interesa";
    else n.estatus = "respondio";
    n.notas = `Respuesta ${hoyMx()}: ${texto.slice(0, 300)}${p.notas ? `\n${p.notas}` : ""}`;
  } else if (entrega === "rebote" || entrega === "demora") {
    // Don't reopen a previous permanent bounce based only on a delay. The
    // legacy rows stay blocked until Dirección reviews them manually.
    if (p.estatus === "rebote") return null;
    n.estatus = entrega;
    if (n.estatus === p.estatus) return null;
    n.notas = p.notas; // leave existing notes unchanged
  } else return null;
  return { n, respuesta: { empresa: p.empresa, ciudad: p.ciudad, correo: p.correo, estatus: n.estatus, de: de || "Gmail", texto: texto.slice(0, 400) } };
}
export async function revisarRespuestas(limite = 120): Promise<Respuesta[]> {
  const todos = Object.values(await leerTodos());
  const abiertos = todos.filter((p) => p.hilo && (p.estatus === "en-secuencia" || p.estatus === "demora"))
    .sort((a, b) => b.ultimoEnvio.localeCompare(a.ultimoEnvio)).slice(0, limite);
  const avisos = await avisosRecientes().catch(() => [] as GmailMeta[]);
  const salida: Respuesta[] = [];
  for (let i = 0; i < abiertos.length; i += 8) {
    const bloque = await Promise.all(abiertos.slice(i, i + 8).map(async (p) => {
      try {
        const r = resultado(p, await mensajesHilo(p), avisos);
        return r && await guardarSiIgual(p, r.n) ? r.respuesta : null;
      } catch { return null; }
    }));
    for (const r of bloque) if (r) salida.push(r);
  }
  return salida;
}

/**
 * Coteja la base con los enviados de Gmail: a quién ya se le escribió, cuántos correos lleva, cuándo y en qué hilo.
 * Sirve después de restaurar un respaldo, para no repetir correos y poder seguir en el mismo hilo.
 */
export async function reconstruir() {
  const ids: string[] = [];
  let pagina = "";
  do {
    const r = await google(`${GMAIL}/messages?${new URLSearchParams({ q: "in:sent after:2026/12/06", maxResults: "500", ...(pagina ? { pageToken: pagina } : {}) })}`);
    ids.push(...(r.messages ?? []).map((m: { id: string }) => m.id));
    pagina = r.nextPageToken ?? "";
  } while (pagina && ids.length < 3000);

  type Enviado = { para: string; asunto: string; mensajeId: string; hilo: string; ms: number };
  const enviados: Enviado[] = [];
  for (let i = 0; i < ids.length; i += 15) {
    const bloque = await Promise.all(
      ids.slice(i, i + 15).map((id) => google(`${GMAIL}/messages/${id}?format=metadata&metadataHeaders=To&metadataHeaders=Subject&metadataHeaders=Message-ID`)),
    );
    for (const m of bloque) {
      const h = (n: string) => (m.payload?.headers ?? []).find((x: { name: string }) => x.name.toLowerCase() === n)?.value ?? "";
      const para = (h("to").match(/[^\s<>,"]+@[^\s<>,"]+/)?.[0] ?? "").toLowerCase();
      if (para && para !== ORGANIZADOR) enviados.push({ para, asunto: h("subject"), mensajeId: h("message-id"), hilo: String(m.threadId), ms: Number(m.internalDate) });
    }
  }
  enviados.sort((a, b) => a.ms - b.ms);
  const porCorreo = new Map<string, Enviado[]>();
  for (const e of enviados) porCorreo.set(e.para, [...(porCorreo.get(e.para) ?? []), e]);

  const diaMx = (ms: number) => new Date(ms - 6 * 3600_000).toISOString().slice(0, 10);
  const todos = Object.values(await leerTodos());
  const cambiados: Prospecto[] = [];
  const conocidos = new Set<string>();
  for (const p of todos) {
    if (!p.correo) continue;
    conocidos.add(p.correo);
    const suyos = porCorreo.get(p.correo);
    if (!suyos) continue;
    const primero = suyos[0];
    const delHilo = suyos.filter((e) => e.hilo === primero.hilo);
    const paso = Math.max(p.paso, Math.min(4, delHilo.length));
    const n: Prospecto = {
      ...p,
      hilo: primero.hilo,
      mensajeId: primero.mensajeId,
      paso,
      enviado: diaMx(primero.ms),
      ultimoEnvio: diaMx(delHilo[delHilo.length - 1].ms),
      variante: p.variante || (/^¿/.test(primero.asunto) ? "A" : /^pregunta r/i.test(primero.asunto) ? "B" : /^una hora/i.test(primero.asunto) ? "C" : ""),
      estatus: p.estatus === "nuevo" || p.estatus === "sin-correo" ? "en-secuencia" : p.estatus,
    };
    if ((Object.keys(n) as (keyof Prospecto)[]).some((k) => n[k] !== p[k])) cambiados.push({ ...n, cambio: new Date().toISOString() });
  }
  await guardar(cambiados);
  return {
    enviadosEnGmail: enviados.length,
    actualizados: cambiados.length,
    // Marcados como contactados en la base, pero sin correo en Gmail.
    sinRastro: todos.filter((p) => p.paso > 0 && !porCorreo.has(p.correo)).map((p) => p.empresa),
    // Destinatarios que no están en la base (también salen aquí los correos normales de Dirección).
    sinFicha: [...porCorreo.keys()].filter((c) => !conocidos.has(c)).length,
  };
}

const ESTATUS_TEXTO: Record<string, string> = { respondio: "Respondió", "no-interesa": "Dijo que no le interesa", baja: "Pidió no recibir más correos" };

/** Avisa a Dirección (a su propio correo) cuando un prospecto contesta. Los rebotes no se avisan. */
export async function alertar(respuestas: Respuesta[]) {
  const r = respuestas.filter((x) => x.estatus !== "rebote" && x.estatus !== "demora");
  if (!r.length) return 0;
  const principal = r.find((x) => x.estatus === "respondio") ?? r[0];
  const asunto = r.length === 1 ? `🔔 Te contestó ${principal.empresa} (${principal.ciudad})` : `🔔 Te contestaron ${r.length} prospectos: ${principal.empresa} y más`;
  const cuerpo = [
    "Aviso automático del tablero de prospectos.",
    "",
    ...r.flatMap((x) => [
      `• ${x.empresa} (${x.ciudad}) · ${ESTATUS_TEXTO[x.estatus] ?? x.estatus}`,
      `  De: ${x.de}`,
      `  Dijo: "${x.texto}"`,
      "",
    ]),
    "Contéstale desde Gmail en el mismo hilo (busca el nombre de la empresa en tu bandeja).",
    `Tablero: ${SITIO}/prospectos`,
  ].join("\n");
  const c = await leerConfig();
  await mandar({ para: ORGANIZADOR, asunto, cuerpo, nombre: `Tablero de prospectos (${c.firmaNombre})` });
  return r.length;
}

/** Manda UN correo: primero un seguimiento que ya toque; si no hay, uno nuevo (rotando ciudad y versión). */
export async function siguiente(): Promise<{ enviado: boolean; motivo?: string; empresa?: string; paso?: number; variante?: string; ciudad?: string }> {
  const c = await leerConfig();
  if (!c.activo) return { enviado: false, motivo: "Los envíos no están activados en el tablero." };
  const cont = await contadores();
  if (cont.total >= TOPE_TOTAL) return { enviado: false, motivo: "Ya se llegó al tope de hoy." };
  const hoy = hoyMx();
  const todos = Object.values(await leerTodos());

  // 1) Seguimientos pendientes.
  const toca = todos
    .filter((p) => p.estatus === "en-secuencia" && p.hilo && p.paso >= 1 && p.paso < 4 && p.ultimoEnvio !== hoy)
    .filter((p) => diasEntre(p.enviado, hoy) >= DIAS_PASO[p.paso + 1])
    // Si hubo una pausa, los seguimientos no se juntan: se respeta la separación entre un correo y el siguiente.
    .filter((p) => diasEntre(p.ultimoEnvio || p.enviado, hoy) >= DIAS_PASO[p.paso + 1] - (DIAS_PASO[p.paso] ?? 0))
    .sort((a, b) => a.enviado.localeCompare(b.enviado))[0];
  if (toca) {
    // Recheck immediately before each follow-up in case the hourly scan has not
    // seen a split-thread DSN yet. Unavailable Gmail => no follow-up.
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(toca.correo)) return { enviado: false, motivo: "Correo inválido; revisar prospecto." };
    try {
      const [mensajes, avisos] = await Promise.all([mensajesHilo(toca), avisosRecientes(toca.correo)]);
      const r = resultado(toca, mensajes, avisos);
      if (r) {
        await guardarSiIgual(toca, r.n);
        return { enviado: false, motivo: "Seguimiento detenido por respuesta o aviso de entrega." };
      }
    } catch { return { enviado: false, motivo: "No pude verificar la entrega anterior; se detuvo el seguimiento." }; }
    if (!(await sigueIgual(toca))) return { enviado: false, motivo: "La ficha cambió; vuelvo a revisar en el próximo intento." };
    const paso = toca.paso + 1;
    const t = armarCorreo(toca, paso, toca.variante, firmaDe(c));
    const asunto = armarCorreo(toca, 1, toca.variante, firmaDe(c)).asunto;
    await mandar({ para: toca.correo, asunto: `Re: ${asunto}`, cuerpo: t.cuerpo, nombre: c.firmaNombre, hilo: toca.hilo, responderA: toca.mensajeId });
    await guardar([{ ...toca, paso, ultimoEnvio: hoy, cambio: new Date().toISOString() }]);
    await contar(false);
    return { enviado: true, empresa: toca.empresa, paso, variante: toca.variante, ciudad: toca.ciudad };
  }

  // 2) Uno nuevo.
  if (cont.nuevos >= c.limiteNuevos) return { enviado: false, motivo: `Ya salieron los ${c.limiteNuevos} correos nuevos de hoy.` };
  const candidatos = todos.filter((p) => p.estatus === "nuevo" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.correo));
  if (!candidatos.length) return { enviado: false, motivo: "No hay prospectos nuevos con correo." };
  // Rotar ciudades: la que menos correos lleva hoy primero.
  const hoyPorCiudad = new Map<string, number>();
  for (const p of todos) if (p.enviado === hoy) hoyPorCiudad.set(p.ciudad, (hoyPorCiudad.get(p.ciudad) ?? 0) + 1);
  const ciudadBase = (s: string) => s.split("(")[0].trim();
  candidatos.sort(
    (a, b) => (hoyPorCiudad.get(ciudadBase(a.ciudad)) ?? 0) - (hoyPorCiudad.get(ciudadBase(b.ciudad)) ?? 0) || a.fecha.localeCompare(b.fecha),
  );
  const p = candidatos[0];
  // Versión: la que menos veces se ha usado en ese tipo de giro, para comparar parejo.
  const clave = giroDe(p).clave;
  const usos = new Map(VARIANTES.map((v) => [v.id, 0]));
  for (const x of todos) if (x.variante && giroDe(x).clave === clave) usos.set(x.variante, (usos.get(x.variante) ?? 0) + 1);
  const variante = [...usos].sort((a, b) => a[1] - b[1])[0][0];
  const t = armarCorreo(p, 1, variante, firmaDe(c));
  const r = await mandar({ para: p.correo, asunto: t.asunto, cuerpo: t.cuerpo, nombre: c.firmaNombre });
  await guardar([
    { ...p, estatus: "en-secuencia", variante, paso: 1, enviado: hoy, ultimoEnvio: hoy, hilo: r.hilo, mensajeId: r.mensajeId, cambio: new Date().toISOString() },
  ]);
  await contar(true);
  return { enviado: true, empresa: p.empresa, paso: 1, variante, ciudad: p.ciudad };
}
