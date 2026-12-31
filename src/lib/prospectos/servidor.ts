/*
 * Servidor de Prospectos Solvera: código de acceso y base compartida (Upstash Redis).
 * El código es PROSPECTOS_CODIGO en Vercel; si no existe, se usa el mismo código del tablero de Edgar.
 */
import { ESTATUS_IDS, VARIANTES, idDe, type Prospecto } from "./tipos";

const VENTANA_MS = 15 * 60 * 1000;
const MAX_FALLOS = 5;
const fallos = new Map<string, number[]>();

function codigoCorrecto() {
  const propio = (process.env.PROSPECTOS_CODIGO ?? "").trim();
  if (propio) return propio;
  const [codigo] = (process.env.SANTIAGO_ACCESO ?? "").split("::");
  return (codigo ?? "").trim();
}

export type Revision = { ok: true } | { ok: false; status: number; error: string };

export async function revisarCodigo(req: Request, codigo: string): Promise<Revision> {
  const bueno = codigoCorrecto();
  if (!bueno) return { ok: false, status: 503, error: "Falta activar el acceso en Vercel." };
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "sin-ip";
  const ahora = Date.now();
  const recientes = (fallos.get(ip) ?? []).filter((t) => ahora - t < VENTANA_MS);
  if (recientes.length >= MAX_FALLOS) return { ok: false, status: 429, error: "Demasiados intentos. Espera 15 minutos." };
  if (codigo.trim() !== bueno) {
    recientes.push(ahora);
    fallos.set(ip, recientes);
    if (fallos.size > 5000) fallos.clear();
    await new Promise((r) => setTimeout(r, 400));
    return { ok: false, status: 401, error: "Código incorrecto." };
  }
  fallos.delete(ip);
  return { ok: true };
}

/* ---------- base compartida ---------- */

const CLAVE = "prospectos:lista";

function redis() {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? { url: url.replace(/\/$/, ""), token } : null;
}

export const hayBase = () => redis() !== null;

export async function comando(args: (string | number)[]) {
  const r = redis();
  if (!r) throw new Error("sin base");
  const res = await fetch(r.url, {
    method: "POST",
    headers: { Authorization: `Bearer ${r.token}`, "Content-Type": "application/json" },
    body: JSON.stringify(args),
    cache: "no-store",
  });
  const d = await res.json();
  if (!res.ok || d.error) throw new Error(d.error || `Redis ${res.status}`);
  return d.result;
}

/** Lee todos los prospectos (por partes, para que aguante miles). */
export async function leerTodos(): Promise<Record<string, Prospecto>> {
  const salida: Record<string, Prospecto> = {};
  let cursor = "0";
  do {
    const [sig, plano] = (await comando(["HSCAN", CLAVE, cursor, "COUNT", 1000])) as [string, string[]];
    for (let i = 0; i + 1 < plano.length; i += 2) {
      try {
        salida[plano[i]] = JSON.parse(plano[i + 1]);
      } catch {}
    }
    cursor = sig;
  } while (cursor !== "0");
  return salida;
}

async function leerVarios(ids: string[]): Promise<(Prospecto | null)[]> {
  if (!ids.length) return [];
  const crudo = (await comando(["HMGET", CLAVE, ...ids])) as (string | null)[];
  return crudo.map((x) => {
    try {
      return x ? (JSON.parse(x) as Prospecto) : null;
    } catch {
      return null;
    }
  });
}

export async function guardar(lista: Prospecto[]) {
  for (let i = 0; i < lista.length; i += 200) {
    const args: string[] = ["HSET", CLAVE];
    for (const p of lista.slice(i, i + 200)) args.push(p.id, JSON.stringify(p));
    if (args.length > 2) await comando(args);
  }
}

export async function sigueIgual(p: Prospecto): Promise<boolean> {
  return (await comando(["HGET", CLAVE, p.id])) === JSON.stringify(p);
}

/** Guarda solo si la ficha sigue igual; respeta cambios manuales concurrentes. */
export async function guardarSiIgual(anterior: Prospecto, siguiente: Prospecto): Promise<boolean> {
  if (anterior.id !== siguiente.id) return false;
  const script = "if redis.call('HGET',KEYS[1],ARGV[1]) == ARGV[2] then redis.call('HSET',KEYS[1],ARGV[1],ARGV[3]); return 1 else return 0 end";
  return Number(await comando(["EVAL", script, 1, CLAVE, anterior.id, JSON.stringify(anterior), JSON.stringify(siguiente)])) === 1;
}

const txt = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);
const fecha = (v: unknown) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v ?? "")) ? String(v) : "");

function datosBase(x: Record<string, unknown>) {
  return {
    empresa: txt(x.empresa, 160),
    giro: txt(x.giro, 120),
    ciudad: txt(x.ciudad, 120),
    sitio: txt(x.sitio, 300),
    telefono: txt(x.telefono, 160),
    correo: txt(x.correo, 200).toLowerCase(),
    contacto: txt(x.contacto, 160),
    redes: txt(x.redes, 400),
    senal: txt(x.senal, 500),
    solucion: txt(x.solucion, 200),
    fuente: txt(x.fuente, 400),
  };
}

/** Seguimiento de un respaldo (estatus, correos enviados, hilo…), validado. */
function seguimientoDe(x: Record<string, unknown>, correo: string) {
  return {
    estatus: ESTATUS_IDS.includes(x.estatus as never) ? (x.estatus as Prospecto["estatus"]) : correo ? ("nuevo" as const) : ("sin-correo" as const),
    variante: VARIANTES.some((v) => v.id === x.variante) ? String(x.variante) : "",
    paso: Math.max(0, Math.min(4, Number(x.paso) || 0)),
    enviado: fecha(x.enviado),
    ultimoEnvio: fecha(x.ultimoEnvio),
    respondio: fecha(x.respondio),
    hilo: txt(x.hilo, 60),
    mensajeId: txt(x.mensajeId, 300),
  };
}

/**
 * Agrega prospectos nuevos. Los que ya existen (misma empresa y ciudad, o mismo correo) se saltan.
 * Con conSeguimiento se respeta el estatus que traen (para restaurar un respaldo).
 */
export async function importar(entrada: Record<string, unknown>[], conSeguimiento = false) {
  const todos = await leerTodos();
  const correos = new Set(Object.values(todos).map((p) => p.correo).filter(Boolean));
  const nuevos: Prospecto[] = [];
  let repetidos = 0;
  for (const x of entrada.slice(0, 500)) {
    const b = datosBase(x);
    if (!b.empresa) continue;
    const id = idDe(b.empresa, b.ciudad);
    if (todos[id] || (b.correo && correos.has(b.correo)) || nuevos.some((n) => n.id === id)) {
      repetidos++;
      continue;
    }
    nuevos.push({
      id,
      fecha: fecha(x.fecha) || new Date().toISOString().slice(0, 10),
      ...b,
      estatus: b.correo ? "nuevo" : "sin-correo",
      variante: "",
      paso: 0,
      enviado: "",
      ultimoEnvio: "",
      respondio: "",
      notas: txt(x.notas, 1000),
      hilo: "",
      mensajeId: "",
      ...(conSeguimiento ? seguimientoDe(x, b.correo) : {}),
      cambio: new Date().toISOString(),
    });
    if (b.correo) correos.add(b.correo);
  }
  await guardar(nuevos);
  return { agregados: nuevos.length, repetidos, total: Object.keys(todos).length + nuevos.length };
}

/** Cambia el seguimiento (y, si se corrigen, los datos de contacto) de uno o varios prospectos. */
export async function marcar(cambios: Record<string, Record<string, unknown>>) {
  const ids = Object.keys(cambios).slice(0, 1000).filter((id) => id && id.length <= 200);
  const actuales = await leerVarios(ids);
  const listos: Prospecto[] = [];
  ids.forEach((id, i) => {
    const p = actuales[i];
    const c = cambios[id];
    if (!p || typeof c !== "object" || !c) return;
    const n: Prospecto = { ...p };
    if ("estatus" in c && ESTATUS_IDS.includes(c.estatus as never)) n.estatus = c.estatus as Prospecto["estatus"];
    if ("variante" in c) n.variante = VARIANTES.some((v) => v.id === c.variante) ? String(c.variante) : "";
    if ("paso" in c) n.paso = Math.max(0, Math.min(4, Number(c.paso) || 0));
    if ("enviado" in c) n.enviado = fecha(c.enviado);
    if ("ultimoEnvio" in c) n.ultimoEnvio = fecha(c.ultimoEnvio);
    if ("respondio" in c) n.respondio = fecha(c.respondio);
    if ("notas" in c) n.notas = txt(c.notas, 1000);
    if ("correo" in c) n.correo = txt(c.correo, 200).toLowerCase();
    if ("contacto" in c) n.contacto = txt(c.contacto, 160);
    n.cambio = new Date().toISOString();
    listos.push(n);
  });
  await guardar(listos);
  return listos;
}
