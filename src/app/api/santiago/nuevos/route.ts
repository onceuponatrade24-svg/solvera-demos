import { NextResponse } from "next/server";
import { borrarNuevo, guardarNuevo, hayBase, leerNuevos, revisarCodigo } from "@/lib/santiago/servidor";

/*
 * Seguimientos nuevos que Santiago agrega desde el tablero (nombre, celular, ciudad y viñeta).
 * GET    → { nuevos: [...] }
 * POST   → { cliente, celular, ciudad, vineta } agrega uno.
 * DELETE → ?id=... quita uno.
 * Encabezado x-codigo con el código de acceso.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const sinBase = () => NextResponse.json({ ok: false, error: "Todavía no hay base compartida." }, { status: 503 });
const txt = (v: unknown, max: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);

async function revisar(req: Request) {
  const rev = await revisarCodigo(req, req.headers.get("x-codigo") ?? "");
  if (!rev.ok) return NextResponse.json({ ok: false, error: rev.error }, { status: rev.status });
  if (!hayBase()) return sinBase();
  return null;
}

export async function GET(req: Request) {
  const no = await revisar(req);
  if (no) return no;
  try {
    return NextResponse.json({ ok: true, nuevos: await leerNuevos() }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ ok: false, error: "No pude leer la base compartida." }, { status: 502 });
  }
}

export async function POST(req: Request) {
  const no = await revisar(req);
  if (no) return no;
  let b: Record<string, unknown> = {};
  try {
    b = (await req.json()) ?? {};
  } catch {}
  const cliente = txt(b.cliente, 100);
  const vineta = txt(b.vineta, 15).toUpperCase();
  if (!cliente) return NextResponse.json({ ok: false, error: "Escribe el nombre." }, { status: 400 });
  if (!vineta) return NextResponse.json({ ok: false, error: "Escribe o elige la viñeta." }, { status: 400 });
  // Fecha de hoy en la Ciudad de México.
  const fecha = new Date(Date.now() - 6 * 3600_000).toISOString().slice(0, 10);
  const nuevo = {
    id: `nuevo-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    cliente,
    celular: txt(b.celular, 40),
    ciudad: txt(b.ciudad, 60),
    vineta,
    fecha,
  };
  try {
    await guardarNuevo(nuevo.id, nuevo);
    return NextResponse.json({ ok: true, nuevo });
  } catch {
    return NextResponse.json({ ok: false, error: "No pude guardar en la base compartida." }, { status: 502 });
  }
}

export async function DELETE(req: Request) {
  const no = await revisar(req);
  if (no) return no;
  const id = txt(new URL(req.url).searchParams.get("id"), 60);
  if (!/^nuevo-[a-z0-9-]+$/.test(id)) return NextResponse.json({ ok: false, error: "Falta el registro." }, { status: 400 });
  try {
    await borrarNuevo(id);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false, error: "No pude quitarlo de la base compartida." }, { status: 502 });
  }
}
