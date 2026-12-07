import { NextResponse } from "next/server";
import { hayBase, importar, revisarCodigo } from "@/lib/prospectos/servidor";

/*
 * Agrega prospectos nuevos sin duplicar (los usa la búsqueda diaria).
 * POST { prospectos: [{ empresa, giro, ciudad, sitio, telefono, correo, contacto, redes, senal, solucion, fuente, fecha }] }
 * Encabezado x-codigo.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const rev = await revisarCodigo(req, req.headers.get("x-codigo") ?? "");
  if (!rev.ok) return NextResponse.json({ ok: false, error: rev.error }, { status: rev.status });
  if (!hayBase()) return NextResponse.json({ ok: false, error: "Todavía no hay base compartida." }, { status: 503 });
  let lista: Record<string, unknown>[] = [];
  try {
    const d = await req.json();
    lista = Array.isArray(d?.prospectos) ? d.prospectos.filter((x: unknown) => x && typeof x === "object") : [];
  } catch {}
  try {
    return NextResponse.json({ ok: true, ...(await importar(lista)) });
  } catch {
    return NextResponse.json({ ok: false, error: "No pude guardar en la base compartida." }, { status: 502 });
  }
}
