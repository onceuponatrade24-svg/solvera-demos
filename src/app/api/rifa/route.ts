import { NextResponse } from "next/server";

/*
 * Control remoto de la ruleta (/rifa).
 * El celular manda órdenes (girar / cerrar) y la computadora del proyector las lee.
 * GET  ?sala=ABC123          → { cmd, estado }
 * POST { sala, accion:"girar"|"cerrar"|"reiniciar", premio }   (celular)
 * POST { sala, accion:"estado", estado }           (proyector)
 * Se guarda en el mismo Upstash Redis del proyecto, con caducidad de 2 días.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TTL = String(60 * 60 * 48);
const SALA = /^[A-Z0-9]{6}$/;
const PREMIOS = ["gen", "patin", "maruchan"];

function redis() {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? { url: url.replace(/\/$/, ""), token } : null;
}

async function comando(args: string[]) {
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

const json = (d: unknown, status = 200) =>
  NextResponse.json(d, { status, headers: { "Cache-Control": "no-store" } });

const parse = (s: unknown) => {
  try {
    return typeof s === "string" ? JSON.parse(s) : null;
  } catch {
    return null;
  }
};

export async function GET(req: Request) {
  const sala = (new URL(req.url).searchParams.get("sala") ?? "").toUpperCase();
  if (!SALA.test(sala)) return json({ ok: false, error: "Código de sala no válido." }, 400);
  if (!redis()) return json({ ok: false, error: "Sin base compartida." }, 503);
  try {
    const [cmd, estado] = (await comando(["MGET", `rifa:cmd:${sala}`, `rifa:est:${sala}`])) ?? [];
    return json({ ok: true, cmd: parse(cmd), estado: parse(estado) });
  } catch {
    return json({ ok: false, error: "No pude leer la base." }, 502);
  }
}

export async function POST(req: Request) {
  let b: Record<string, unknown>;
  try {
    b = await req.json();
  } catch {
    return json({ ok: false, error: "Datos no válidos." }, 400);
  }
  const sala = String(b.sala ?? "").toUpperCase();
  if (!SALA.test(sala)) return json({ ok: false, error: "Código de sala no válido." }, 400);
  if (!redis()) return json({ ok: false, error: "Sin base compartida." }, 503);
  try {
    if (b.accion === "girar" || b.accion === "cerrar" || b.accion === "reiniciar") {
      const premio = PREMIOS.includes(String(b.premio)) ? String(b.premio) : "gen";
      const cmd = { id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, accion: b.accion, premio };
      await comando(["SET", `rifa:cmd:${sala}`, JSON.stringify(cmd), "EX", TTL]);
      return json({ ok: true, cmd });
    }
    if (b.accion === "estado") {
      const e = (b.estado ?? {}) as Record<string, unknown>;
      const estado = {
        girando: !!e.girando,
        ganador: String(e.ganador ?? "").slice(0, 80),
        premio: PREMIOS.includes(String(e.premio)) ? String(e.premio) : "gen",
        quedan: Number(e.quedan) || 0,
        ganadores: Number(e.ganadores) || 0,
        lista: (Array.isArray(e.lista) ? e.lista : []).slice(-15).map((x: { n?: unknown; p?: unknown; i?: unknown }) => ({
          i: Number(x?.i) || 0,
          n: String(x?.n ?? "").slice(0, 80),
          p: PREMIOS.includes(String(x?.p)) ? String(x?.p) : "gen",
        })),
        t: Date.now(),
      };
      await comando(["SET", `rifa:est:${sala}`, JSON.stringify(estado), "EX", TTL]);
      return json({ ok: true });
    }
    return json({ ok: false, error: "Acción no válida." }, 400);
  } catch {
    return json({ ok: false, error: "No pude guardar en la base." }, 502);
  }
}
