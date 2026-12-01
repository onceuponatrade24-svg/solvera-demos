import { createHmac, timingSafeEqual } from "node:crypto";
import { acceso } from "@/lib/santiago/servidor";
import { cliente, ORGANIZADOR, redireccion } from "@/lib/santiago/google";

/*
 * Google regresa aquí después de que Dirección autoriza.
 * Muestra el token UNA vez para pegarlo en Vercel como GOOGLE_AGENDA_TOKEN.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function pagina(titulo: string, cuerpo: string, status = 200) {
  return new Response(
    `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(
      titulo,
    )}</title><style>body{font-family:system-ui,sans-serif;max-width:640px;margin:40px auto;padding:0 16px;color:#1a1a1a;background:#fff}h1{font-size:22px}code,textarea{font-family:ui-monospace,monospace}textarea{width:100%;height:110px;padding:10px;border:1px solid #dcdcdc;border-radius:10px;font-size:13px}button{margin-top:8px;padding:10px 16px;border:0;border-radius:999px;background:#ff6a00;color:#fff;font-weight:700;cursor:pointer}li{margin:6px 0}</style></head><body>${cuerpo}</body></html>`,
    { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } },
  );
}

function estadoValido(state: string) {
  const [t, azar, firma] = state.split(".");
  if (!t || !azar || !firma || Date.now() - +t > 15 * 60_000) return false;
  const esperada = createHmac("sha256", acceso()?.llave ?? "sin-llave").update(`${t}.${azar}`).digest("base64url");
  const a = Buffer.from(firma);
  const b = Buffer.from(esperada);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const c = cliente();
  if (!c) return pagina("Falta configurar", "<h1>Faltan las llaves de Google en Vercel.</h1>", 503);
  if (!estadoValido(url.searchParams.get("state") ?? "")) {
    return pagina("Liga vencida", "<h1>La liga venció o no es válida.</h1><p>Vuelve a empezar desde el paso de conectar.</p>", 400);
  }
  const code = url.searchParams.get("code");
  if (!code) return pagina("Cancelado", `<h1>No se autorizó.</h1><p>${esc(url.searchParams.get("error") ?? "")}</p>`, 400);

  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: c.id,
      client_secret: c.secreto,
      redirect_uri: redireccion(url.origin),
      grant_type: "authorization_code",
    }),
    cache: "no-store",
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.refresh_token) {
    return pagina("No se pudo", `<h1>Google no regresó el permiso.</h1><p>${esc(d.error_description || d.error || "")}</p>`, 502);
  }
  // El correo viene del propio Google (id_token recibido directo de su servidor).
  let correo = "";
  try {
    correo = String(JSON.parse(Buffer.from(String(d.id_token).split(".")[1], "base64url").toString()).email ?? "").toLowerCase();
  } catch {}
  if (correo !== ORGANIZADOR) {
    return pagina(
      "Cuenta equivocada",
      `<h1>Entraste con ${esc(correo || "otra cuenta")}.</h1><p>Hay que conectar con <b>${esc(ORGANIZADOR)}</b>. Vuelve a empezar y elige esa cuenta.</p>`,
      403,
    );
  }
  return pagina(
    "Google conectado",
    `<h1>✓ Cuenta ${esc(correo)} autorizada</h1>
<p>Último paso: copia este texto y pégalo en Vercel como <b>GOOGLE_AGENDA_TOKEN</b> (Production). Luego da <b>Redeploy</b>.</p>
<textarea id="t" readonly>${esc(d.refresh_token)}</textarea>
<button onclick="navigator.clipboard.writeText(document.getElementById('t').value);this.textContent='¡Copiado!'">Copiar</button>
<ol><li>Es como una llave: no lo mandes por WhatsApp ni correo.</li><li>Esta página no se guarda; si la cierras, se puede volver a conectar.</li></ol>`,
  );
}
