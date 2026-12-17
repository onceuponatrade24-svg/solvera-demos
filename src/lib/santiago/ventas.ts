/*
 * Seguimiento de Ventas: convierte las pestañas de ventas (W y KT) en registros
 * para la tabla de llamadas. Nunca incluye pendientes.
 * MDT = ventas de vendedores MDT (archivo "Ventas vendedores MDT").
 * ENTREGAS WHATSAPP = tarjetas de contacto de los grupos "Entregas"; su columna Origen
 * dice quién la mandó: PF (Sofía / Rodrigo Cortés / Pulso Fino), W (Alfredo Valencia),
 * KT (Kingoftime) o ENT (otra persona, por ejemplo el repartidor).
 * CLIENTES SOLVERA = proyectos de Solvera (origen SOL, se ve como "TEPIC").
 * Además, los seguimientos que Santiago agrega desde el tablero llevan la viñeta que él escriba.
 */

import { PAQUETES } from "@/data/portafolio";
import { PAGINAS_WEB, SOLUCIONES } from "@/data/soluciones";

/** W, KT, MDT, PF, ENT, TEPIC o cualquier viñeta que Santiago escriba al agregar un seguimiento. */
export type Origen = string;

/** Seguimiento que Santiago agrega desde el tablero (se guarda en la nube compartida). */
export type Nuevo = { id: string; cliente: string; celular: string; ciudad: string; vineta: string; fecha: string };

/** La sección de proyectos de Solvera trae "SOL" en la hoja; en el tablero se llama TEPIC. */
const etiquetaDe = (o: string) => (o === "SOL" ? "TEPIC" : o);

export type Registro = {
  id: string;
  origen: Origen;
  anio: number;
  /** Fecha de contacto (anticipo) en formato AAAA-MM-DD; vacío si no se sabe. */
  fechaContacto: string;
  numVenta: string;
  medio: string;
  cliente: string;
  celular: string;
  ciudad: string;
  /** Nota que trae la hoja (Entregas WhatsApp: quién la mandó y cuánto liquida). */
  nota: string;
  /** Cuántas compras tiene este teléfono en todo el listado (1 = una sola). */
  compras: number;
  /** De qué hojas salieron esas compras. */
  origenes: Origen[];
  /** true = lo agregó Santiago desde el tablero (se puede quitar). */
  agregado?: boolean;
};

const PESTANAS: { nombre: string; origen: Origen }[] = [
  { nombre: "VENTAS EDGAR WE", origen: "W" },
  { nombre: "VENTAS EDGAR KT", origen: "KT" },
  { nombre: "VENTAS MDT", origen: "MDT" },
  { nombre: "ENTREGAS WHATSAPP", origen: "PF" },
  { nombre: "CLIENTES SOLVERA", origen: "SOL" },
];
export const ANIOS = [2025, 2026] as const;

const txt = (v: unknown) => String(v ?? "").replace(/\s+/g, " ").trim();

/** Año de "01/ene/2026", "29/04/2026" o "7/jun/2025". */
function anioDe(fecha: string): number | null {
  const m = txt(fecha).match(/\/(\d{4})\b/);
  return m ? +m[1] : null;
}

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

/** "01/ene/2026", "29/04/2026" → "2026-01-01", "2026-04-29". */
function fechaDe(fecha: string): string {
  const m = txt(fecha).toLowerCase().match(/^(\d{1,2})\/([a-z]{3}|\d{1,2})\/(\d{4})/);
  if (!m) return "";
  const mes = /\d/.test(m[2]) ? +m[2] : MESES.indexOf(m[2]) + 1;
  if (mes < 1 || mes > 12) return "";
  return `${m[3]}-${String(mes).padStart(2, "0")}-${m[1].padStart(2, "0")}`;
}

/** "2026-04-29" → "29/04/2026". */
export function fechaCorta(iso: string): string {
  const [a, m, d] = iso.split("-");
  return iso ? `${d}/${m}/${a}` : "";
}

export function armarRegistros(hojas: Record<string, string[][]>, nuevos: Nuevo[] = []): Registro[] {
  const salida: Registro[] = [];
  for (const { nombre, origen } of PESTANAS) {
    const celdas = hojas[nombre] ?? [];
    const iEnc = celdas.findIndex((f) => f.some((c) => txt(c) === "Cliente") && f.some((c) => txt(c) === "Ciudad"));
    if (iEnc < 0) continue;
    const enc = celdas[iEnc].map((c) => txt(c).toLowerCase());
    const col = (n: string) => enc.findIndex((c) => c.startsWith(n));
    const c = {
      num: col("num"),
      medio: col("medio"),
      anticipo: col("fecha anticipo"),
      entrega: col("fecha entrega"),
      cliente: col("cliente"),
      cel: col("celular"),
      coment: col("comentarios"),
      origen: col("origen"),
      ciudad: col("ciudad"),
    };
    const v = (f: string[], i: number) => (i >= 0 ? txt(f[i]) : "");
    let anioAnterior: number | null = null;
    let fechaAnterior = "";

    celdas.slice(iEnc + 1).forEach((f, i) => {
      const anio = anioDe(v(f, c.anticipo)) ?? anioDe(v(f, c.entrega)) ?? anioAnterior;
      if (anio) anioAnterior = anio;
      let fechaContacto = fechaDe(v(f, c.anticipo)) || fechaDe(v(f, c.entrega));
      if (fechaContacto && +fechaContacto.slice(0, 4) !== anio) fechaContacto = "";
      if (fechaContacto) fechaAnterior = fechaContacto;
      else if (fechaAnterior.startsWith(String(anio))) fechaContacto = fechaAnterior;
      const cliente = v(f, c.cliente);
      // Solo registros con cliente; fuera los pendientes.
      if (!cliente || !anio) return;
      if (/pendiente/i.test(v(f, c.entrega))) return;
      if (!(ANIOS as readonly number[]).includes(anio)) return;
      const o = etiquetaDe((["W", "KT", "MDT", "PF", "ENT", "SOL"] as Origen[]).find((x) => x === v(f, c.origen)) ?? origen);
      salida.push({
        id: `${origen}-${i}-${v(f, c.num)}-${cliente}`.toLowerCase().replace(/\s+/g, "-"),
        origen: o,
        anio,
        fechaContacto,
        numVenta: v(f, c.num),
        medio: v(f, c.medio) || "PUBLICIDAD",
        cliente,
        celular: v(f, c.cel),
        ciudad: ciudadNormal(v(f, c.ciudad)),
        nota: c.origen >= 0 ? v(f, c.coment) : "",
        compras: 1,
        origenes: [o],
      });
    });
  }
  for (const n of nuevos) {
    const anio = +String(n.fecha).slice(0, 4);
    if (!n.id || !n.cliente || !anio) continue;
    const o = etiquetaDe(String(n.vineta || "NUEVO").toUpperCase());
    salida.push({
      id: n.id,
      origen: o,
      anio,
      fechaContacto: /^\d{4}-\d{2}-\d{2}$/.test(n.fecha) ? n.fecha : "",
      numVenta: "",
      medio: "AGREGADO",
      cliente: n.cliente,
      celular: n.celular ?? "",
      ciudad: ciudadNormal(n.ciudad ?? ""),
      nota: "",
      compras: 1,
      origenes: [o],
      agregado: true,
    });
  }
  // Por año y fecha de contacto (las de igual fecha conservan su orden original).
  const ordenadas = salida
    .map((r, i) => ({ r, i }))
    .sort((a, b) => a.r.anio - b.r.anio || (a.r.fechaContacto || "9").localeCompare(b.r.fechaContacto || "9") || a.i - b.i)
    .map((x) => x.r);
  return sinRepetidos(ordenadas);
}

/** Viñetas propias primero (TEPIC y las que agregue Santiago), luego PF, W, KT, MDT, ENT. */
export const ordenOrigen = (o: string) => ["PF", "W", "KT", "MDT", "ENT"].indexOf(o) + 1;

/** Últimos 10 dígitos del teléfono; vacío si no hay un número completo. */
const telClave = (t: string) => {
  const d = t.replace(/\D/g, "");
  return d.length >= 10 ? d.slice(-10) : "";
};

/**
 * Un solo renglón por teléfono: se queda la compra más reciente (año y fecha de
 * contacto) y se anota cuántas compras hubo. Sin teléfono no se junta nada.
 */
function sinRepetidos(lista: Registro[]): Registro[] {
  const grupos = new Map<string, Registro[]>();
  for (const r of lista) {
    const k = telClave(r.celular);
    if (!k) continue;
    const g = grupos.get(k);
    if (g) g.push(r);
    else grupos.set(k, [r]);
  }
  const quitar = new Set<Registro>();
  for (const g of grupos.values()) {
    if (g.length < 2) continue;
    const ultima = g[g.length - 1];
    if (ultima.cliente.replace(/[^\p{L}]/gu, "").length < 3) {
      ultima.cliente = g.reduce((a, r) => (r.cliente.length > a.length ? r.cliente : a), ultima.cliente);
    }
    if (!ultima.ciudad) ultima.ciudad = g.find((r) => r.ciudad)?.ciudad ?? "";
    ultima.compras = g.length;
    ultima.nota = g.map((r) => r.nota).filter(Boolean).join(" · ");
    ultima.origenes = [...new Set(g.map((r) => r.origen))].sort((a, b) => ordenOrigen(a) - ordenOrigen(b));
    for (const r of g) if (r !== ultima) quitar.add(r);
  }
  return lista.filter((r) => !quitar.has(r));
}

/* ---------- llamadas (se guardan en el navegador) ---------- */

export type Estatus = "" | "seguimiento" | "no-seguimiento";
export type Llamada = {
  fecha: string;
  estatus: Estatus;
  producto?: string;
  nivelWeb?: string;
  comentario?: string;
  videollamada?: string;
  /** Liga de Google Meet creada desde el tablero */
  meet?: string;
  /** Liga al evento en Google Calendar */
  meetEvento?: string;
  /** Nombre que Edgar le puso a la reunión */
  meetTitulo?: string;
};

/** Soluciones de Solvera que se le pueden ofrecer al cliente (mismas que en el dashboard). */
export const PRODUCTOS: string[] = [PAGINAS_WEB.nombre, ...SOLUCIONES.map((s) => s.nombre), "Otro"];
export const PRODUCTO_WEB = PAGINAS_WEB.nombre;

/** Niveles de página web (salen de src/data/portafolio.ts). */
export const NIVELES_WEB = PAQUETES.map((p) => ({ nombre: p.nombre, precio: p.precio, nota: p.notaPrecio }));

/**
 * Precio que se llena solo según el producto. Sale de src/data/soluciones.ts:
 * para cambiar un precio, se cambia ahí y se actualiza aquí y en el dashboard.
 */
export function precioDe(producto?: string, nivelWeb?: string): { precio: string; nota: string } | null {
  if (!producto || !PRODUCTOS.includes(producto)) return null;
  if (producto === PRODUCTO_WEB) {
    const n = NIVELES_WEB.find((x) => x.nombre === nivelWeb);
    return n ? { precio: n.precio, nota: n.nota } : null;
  }
  const s = SOLUCIONES.find((x) => x.nombre === producto);
  if (!s) return null;
  // La nota trae extras ("listo en 2 a 3 días"); se queda con la parte del cobro.
  const nota = s.notaPrecio.split(" · ").filter((t) => /\$|pago|mensualidad|implementación|desde/i.test(t)).join(" · ");
  return { precio: s.precio, nota };
}

/**
 * Calendario compartido del equipo: si se pone un correo aquí, se agrega como invitado
 * a cada videollamada que agende Santiago. Vacío = solo en el calendario de quien agenda.
 */
export const CALENDARIO_EQUIPO = "direccion@solveralabs.com.mx";

const LLAVE = "santiago-llamadas-v1";

export function leerLlamadas(): Record<string, Llamada> {
  try {
    const v = JSON.parse(localStorage.getItem(LLAVE) ?? "{}");
    return v && typeof v === "object" && !Array.isArray(v) ? v : {};
  } catch {
    return {};
  }
}

export function guardarLlamadas(l: Record<string, Llamada>) {
  try {
    localStorage.setItem(LLAVE, JSON.stringify(l));
    return true;
  } catch {
    return false;
  }
}

// Ciudad escrita de muchas formas ("Gdl", "Guadalajara", "Querétaro"/"Queretaro") → un solo nombre para filtrar.
const ALIAS_CIUDAD: Record<string, string> = {
  cdmx: "CDMX", "ciudad de mexico": "CDMX", df: "CDMX",
  gdl: "Guadalajara", guadalara: "Guadalajara",
  mty: "Monterrey", slp: "San Luis Potosí", mid: "Mérida",
  vallarta: "Puerto Vallarta", "playa del carnen": "Playa del Carmen", cuancun: "Cancún",
  "c d obregon": "Ciudad Obregón", "cd obregon": "Ciudad Obregón",
  "cd juarez": "Ciudad Juárez", juarez: "Ciudad Juárez",
  "cd victoria": "Ciudad Victoria", "cd acuna": "Ciudad Acuña",
  "chihuahua chihuahua": "Chihuahua", "tepic nayarit": "Tepic",
  "edo mexico": "Estado de México", edomex: "Estado de México",
  cabo: "Los Cabos", "cabo san lucas": "Los Cabos",
};
const CON_ACENTO: Record<string, string> = {
  queretaro: "Querétaro", leon: "León", cancun: "Cancún", torreon: "Torreón", merida: "Mérida",
  "san luis potosi": "San Luis Potosí", culiacan: "Culiacán", mazatlan: "Mazatlán",
  "ciudad juarez": "Ciudad Juárez", "ciudad obregon": "Ciudad Obregón", tepatitlan: "Tepatitlán",
};
const MINUSCULAS = new Set(["de", "del", "la", "las", "los", "y"]);

export function ciudadNormal(c: string): string {
  const k = c.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z ]+/g, " ").replace(/\s+/g, " ").trim();
  if (!k) return "";
  if (k.startsWith("hidalgo del parral")) return "Hidalgo del Parral";
  if (ALIAS_CIUDAD[k]) return ALIAS_CIUDAD[k];
  if (CON_ACENTO[k]) return CON_ACENTO[k];
  return k
    .split(" ")
    .map((p, i) => (i > 0 && MINUSCULAS.has(p) ? p : p[0].toUpperCase() + p.slice(1)))
    .join(" ");
}

/* ---------- cambios que todavía no llegan a la nube ---------- */

const LLAVE_SIN_SUBIR = "santiago-sin-subir-v1";

export function leerSinSubir(): Set<string> {
  try {
    const v = JSON.parse(localStorage.getItem(LLAVE_SIN_SUBIR) ?? "[]");
    return new Set(Array.isArray(v) ? v.filter((x) => typeof x === "string") : []);
  } catch {
    return new Set();
  }
}

export function guardarSinSubir(s: Set<string>) {
  try {
    localStorage.setItem(LLAVE_SIN_SUBIR, JSON.stringify([...s]));
  } catch {}
}

/* ---------- reinicio: cuando Dirección borra todo, cada dispositivo borra lo suyo ---------- */

const LLAVE_REINICIO = "santiago-reinicio";

export function reinicioLocal(): string {
  try {
    return localStorage.getItem(LLAVE_REINICIO) ?? "";
  } catch {
    return "";
  }
}

/** Si la nube trae un reinicio nuevo, borra lo de este dispositivo. Devuelve true si borró. */
export function aplicarReinicio(reinicio: unknown): boolean {
  if (typeof reinicio !== "string" || !reinicio || reinicio === reinicioLocal()) return false;
  try {
    localStorage.removeItem(LLAVE);
    localStorage.removeItem(LLAVE_SIN_SUBIR);
    localStorage.setItem(LLAVE_REINICIO, reinicio);
  } catch {}
  return true;
}

/** Contactado = ya tiene fecha de llamada o un estatus marcado. */
export const contactado = (l?: Llamada) => !!l && (!!l.fecha || !!l.estatus);
