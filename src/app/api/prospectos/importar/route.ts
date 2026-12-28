import { after, NextResponse } from "next/server";
import { respaldar } from "@/lib/prospectos/respaldo";
import { hayBase, importar, revisarCodigo } from "@/lib/prospectos/servidor";

/*
 * Agrega prospectos nuevos sin duplicar (los usa la búsqueda diaria).
 * POST { prospectos: [{ empresa, giro, ciudad, sitio, telefono, correo, contacto, redes, senal, solucion, fuente, fecha }] }
 * Con "seguimiento": true respeta estatus, paso, variante, fechas e hilo (para restaurar un respaldo).
 * Encabezado x-codigo.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request) {
  const rev = await revisarCodigo(req, req.headers.get("x-codigo") ?? "");
  if (!rev.ok) return NextResponse.json({ ok: false, error: rev.error }, { status: rev.status });
  if (!hayBase()) return NextResponse.json({ ok: false, error: "Todavía no hay base compartida." }, { status: 503 });
  let lista: Record<string, unknown>[] = [];
  let seguimiento = false;
  try {
    const d = await req.json();
    seguimiento = d?.seguimiento === true;
    lista = Array.isArray(d?.prospectos) ? d.prospectos.filter((x: unknown) => x && typeof x === "object") : [];
  } catch {}
  try {
    const r = await importar(lista, seguimiento);
    after(respaldar);
    return NextResponse.json({ ok: true, ...r });
  } catch {
    return NextResponse.json({ ok: false, error: "No pude guardar en la base compartida." }, { status: 502 });
  }
}
