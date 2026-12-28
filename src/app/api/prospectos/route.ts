import { after, NextResponse } from "next/server";
import { respaldar } from "@/lib/prospectos/respaldo";
import { hayBase, leerTodos, marcar, revisarCodigo } from "@/lib/prospectos/servidor";

/*
 * Prospectos Solvera.
 * GET  → todos los prospectos.                     Encabezado x-codigo.
 * POST → { cambios: { [id]: {estatus, notas…} } }  guarda el seguimiento.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const sinBase = () => NextResponse.json({ ok: false, error: "Todavía no hay base compartida." }, { status: 503 });

export async function GET(req: Request) {
  const rev = await revisarCodigo(req, req.headers.get("x-codigo") ?? "");
  if (!rev.ok) return NextResponse.json({ ok: false, error: rev.error }, { status: rev.status });
  if (!hayBase()) return sinBase();
  try {
    return NextResponse.json(
      { ok: true, prospectos: await leerTodos() },
      { headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } },
    );
  } catch {
    return NextResponse.json({ ok: false, error: "No pude leer la base compartida." }, { status: 502 });
  }
}

export async function POST(req: Request) {
  const rev = await revisarCodigo(req, req.headers.get("x-codigo") ?? "");
  if (!rev.ok) return NextResponse.json({ ok: false, error: rev.error }, { status: rev.status });
  if (!hayBase()) return sinBase();
  let cambios: Record<string, Record<string, unknown>> = {};
  try {
    cambios = (await req.json())?.cambios ?? {};
  } catch {}
  try {
    const listos = await marcar(cambios);
    after(respaldar);
    return NextResponse.json({ ok: true, guardados: listos.length });
  } catch {
    return NextResponse.json({ ok: false, error: "No pude guardar en la base compartida." }, { status: 502 });
  }
}
