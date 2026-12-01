import { NextResponse } from "next/server";
import { createHmac, randomBytes } from "node:crypto";
import { acceso, revisarCodigo } from "@/lib/santiago/servidor";
import { ALCANCES, cliente, ORGANIZADOR, redireccion } from "@/lib/santiago/google";

/*
 * Paso único: Dirección conecta su cuenta de Google para que el tablero pueda crear reuniones.
 * Se abre como /api/santiago/google/conectar?codigo=XXXX
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function firmar(valor: string) {
  return createHmac("sha256", acceso()?.llave ?? "sin-llave").update(valor).digest("base64url");
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const rev = await revisarCodigo(req, url.searchParams.get("codigo") ?? "");
  if (!rev.ok) return new NextResponse(rev.error, { status: rev.status });
  const c = cliente();
  if (!c) return new NextResponse("Faltan GOOGLE_AGENDA_CLIENT_ID y GOOGLE_AGENDA_CLIENT_SECRET en Vercel.", { status: 503 });

  const nonce = `${Date.now()}.${randomBytes(12).toString("base64url")}`;
  const q = new URLSearchParams({
    client_id: c.id,
    redirect_uri: redireccion(url.origin),
    response_type: "code",
    scope: ALCANCES.join(" "),
    access_type: "offline",
    prompt: "consent",
    login_hint: ORGANIZADOR,
    state: `${nonce}.${firmar(nonce)}`,
  });
  return NextResponse.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${q}`);
}
