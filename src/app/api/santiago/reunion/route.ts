import { NextResponse } from "next/server";
import { revisarCodigo } from "@/lib/santiago/servidor";
import { crearReunion, hayGoogle, ORGANIZADOR, VENDEDOR } from "@/lib/santiago/google";

/*
 * GET  → { google: true|false } para saber si el botón crea la reunión directo.
 * POST → crea la reunión de Google Meet con transcripción automática.
 * Encabezado x-codigo con el código de acceso.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const rev = await revisarCodigo(req, req.headers.get("x-codigo") ?? "");
  if (!rev.ok) return NextResponse.json({ ok: false, error: rev.error }, { status: rev.status });
  return NextResponse.json({ ok: true, google: await hayGoogle(), organizador: ORGANIZADOR, vendedor: VENDEDOR });
}

const txt = (v: unknown, max: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);

export async function POST(req: Request) {
  const rev = await revisarCodigo(req, req.headers.get("x-codigo") ?? "");
  if (!rev.ok) return NextResponse.json({ ok: false, error: rev.error }, { status: rev.status });
  if (!(await hayGoogle())) return NextResponse.json({ ok: false, error: "Falta conectar Google." }, { status: 503 });

  let b: Record<string, unknown> = {};
  try {
    b = (await req.json()) ?? {};
  } catch {}
  const inicio = txt(b.inicio, 16);
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(inicio)) {
    return NextResponse.json({ ok: false, error: "Pon primero la fecha y hora de la videollamada." }, { status: 400 });
  }
  const cliente = txt(b.cliente, 100) || "Cliente";
  const producto = txt(b.producto, 80);
  const lineas = [
    `Cliente: ${cliente}`,
    b.celular ? `Celular: ${txt(b.celular, 40)}` : "",
    b.ciudad ? `Ciudad: ${txt(b.ciudad, 60)}` : "",
    producto ? `Producto ofrecido: ${producto}` : "",
    b.precio ? `Precio: ${txt(b.precio, 80)}` : "",
    b.comentario ? `Comentarios: ${txt(b.comentario, 500)}` : "",
    "",
    "Idioma de la reunión: Español (la transcripción sale en el idioma de la reunión).",
    "Agendada desde Clientes Comercializadora TRD. La transcripción se activa sola.",
  ].filter((x, i, a) => x || (i > 0 && a[i - 1]));

  try {
    const r = await crearReunion({
      titulo: txt(b.titulo, 120) || `Videollamada · ${cliente}${producto ? ` · ${producto}` : ""}`,
      descripcion: lineas.join("\n"),
      inicio,
      minutos: 60,
    });
    return NextResponse.json({ ok: true, ...r });
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : "Google no pudo crear la reunión." },
      { status: 502 },
    );
  }
}
