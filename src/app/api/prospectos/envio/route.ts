import { NextResponse } from "next/server";
import { hayBase, leerTodos, revisarCodigo } from "@/lib/prospectos/servidor";
import { alertar, contadores, gmailListo, guardarConfig, leerConfig, prueba, revisarRespuestas, siguiente, TOPE_TOTAL } from "@/lib/prospectos/envio";
import { armarCorreo } from "@/lib/prospectos/correo";
import { hayGoogle } from "@/lib/santiago/google";

/*
 * Correos a prospectos. Encabezado x-codigo.
 * POST { accion: "estado" }                     → configuración, permiso de Gmail y contadores de hoy
 * POST { accion: "vista", id, variante }        → texto de los 4 correos (sin enviar)
 * POST { accion: "config", activo, firmaNombre, firmaPuesto, limiteNuevos }
 * POST { accion: "prueba", id, variante }       → manda los 4 correos de ejemplo a Dirección
 * POST { accion: "revisar" }                    → busca respuestas y rebotes; avisa a Dirección por correo si alguien contestó
 * POST { accion: "siguiente" }                  → manda UN correo (seguimiento o nuevo)
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const json = (d: unknown, status = 200) => NextResponse.json(d, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(req: Request) {
  const rev = await revisarCodigo(req, req.headers.get("x-codigo") ?? "");
  if (!rev.ok) return json({ ok: false, error: rev.error }, rev.status);
  if (!hayBase()) return json({ ok: false, error: "Todavía no hay base compartida." }, 503);
  let d: Record<string, unknown> = {};
  try {
    d = (await req.json()) ?? {};
  } catch {}
  try {
    switch (d.accion) {
      case "estado": {
        const gmail = hayGoogle() ? await gmailListo() : { ok: false, error: "Google no está conectado." };
        return json({ ok: true, config: await leerConfig(), gmail, hoy: await contadores(), tope: TOPE_TOTAL });
      }
      case "vista": {
        const p = (await leerTodos())[String(d.id ?? "")];
        if (!p) return json({ ok: false, error: "No encontré ese prospecto." }, 404);
        const c = await leerConfig();
        const f = { nombre: c.firmaNombre, puesto: c.firmaPuesto };
        return json({ ok: true, correos: [1, 2, 3, 4].map((paso) => armarCorreo(p, paso, String(d.variante ?? "A"), f)) });
      }
      case "config":
        await guardarConfig({
          ...(typeof d.activo === "boolean" ? { activo: d.activo } : {}),
          ...(typeof d.firmaNombre === "string" ? { firmaNombre: d.firmaNombre } : {}),
          ...(typeof d.firmaPuesto === "string" ? { firmaPuesto: d.firmaPuesto } : {}),
          ...(d.limiteNuevos !== undefined ? { limiteNuevos: Number(d.limiteNuevos) } : {}),
        });
        return json({ ok: true, config: await leerConfig() });
      case "prueba": {
        const p = (await leerTodos())[String(d.id ?? "")];
        if (!p) return json({ ok: false, error: "No encontré ese prospecto." }, 404);
        await prueba(p, String(d.variante ?? "A"));
        return json({ ok: true });
      }
      case "revisar": {
        const cambios = await revisarRespuestas();
        return json({ ok: true, cambios, avisados: await alertar(cambios) });
      }
      case "siguiente":
        return json({ ok: true, ...(await siguiente()) });
      default:
        return json({ ok: false, error: "Acción desconocida." }, 400);
    }
  } catch (e) {
    return json({ ok: false, error: e instanceof Error ? e.message : "Error" }, 502);
  }
}
