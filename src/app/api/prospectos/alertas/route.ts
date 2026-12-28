import { NextResponse } from "next/server";
import { hayBase } from "@/lib/prospectos/servidor";
import { alertar, gmailListo, revisarRespuestas } from "@/lib/prospectos/envio";
import { respaldar } from "@/lib/prospectos/respaldo";
import { hayGoogle } from "@/lib/santiago/google";

/*
 * Revisión automática de respuestas (Vercel Cron, cada hora de 8 AM a 9 PM CDMX; ver vercel.json).
 * Si un prospecto contestó, lo marca en el tablero y le manda a Dirección un correo de aviso.
 * También pasa a la hoja de respaldo lo que haya faltado.
 * Solo la llama el cron de Vercel: con CRON_SECRET (Authorization: Bearer) o, si no existe, el agente vercel-cron.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  const secreto = process.env.CRON_SECRET;
  const permitido = secreto
    ? req.headers.get("authorization") === `Bearer ${secreto}`
    : /vercel-cron/i.test(req.headers.get("user-agent") ?? "");
  if (!permitido) return NextResponse.json({ ok: false }, { status: 401 });
  if (!hayBase() || !(await hayGoogle()) || !(await gmailListo()).ok) return NextResponse.json({ ok: true, omitido: true });
  const cambios = await revisarRespuestas();
  const avisados = await alertar(cambios);
  const respaldo = await respaldar();
  return NextResponse.json({ ok: true, revisados: cambios.length, avisados, respaldo: respaldo.ok }, { headers: { "Cache-Control": "no-store" } });
}
