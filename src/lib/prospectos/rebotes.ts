/* Gmail DSNs: only authenticated-looking delivery-status notices for a specific sent message. */
export type GmailMeta = {
  id?: string;
  threadId?: string;
  internalDate?: string;
  snippet?: string;
  payload?: { headers?: { name: string; value: string }[] };
};
export type Entrega = "rebote" | "demora" | "entregado";
export const cabecera = (m: GmailMeta, n: string) =>
  m.payload?.headers?.find((h) => h.name.toLowerCase() === n.toLowerCase())?.value ?? "";
const emails = (s: string) => [...s.toLowerCase().matchAll(/[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9.-]+\.[a-z]{2,}/g)].map((m) => m[0]);
const ids = (s: string) => s.match(/<[^<>\s]+>/g) ?? [];
export const cabecerasEntrega = ["From", "To", "Subject", "Message-ID", "In-Reply-To", "References", "X-Failed-Recipients", "Content-Type", "Auto-Submitted", "Authentication-Results"];
export const esAvisoEntrega = (m: GmailMeta) =>
  emails(cabecera(m, "From")).some((a) => a === "mailer-daemon@googlemail.com" || a === "mailer-daemon@gmail.com") &&
  /multipart\/report.*report-type\s*=\s*"?delivery-status/i.test(cabecera(m, "Content-Type")) &&
  /^auto-replied$/i.test(cabecera(m, "Auto-Submitted")) &&
  /dkim=pass[^;]*header\.i=@(?:googlemail|gmail)\.com/i.test(cabecera(m, "Authentication-Results"));
export function avisoEntrega(m: GmailMeta, enviados: GmailMeta[], correo: string, organizador: string, hilo: string): Entrega | null {
  if (!esAvisoEntrega(m)) return null;
  const destinatario = correo.trim().toLowerCase();
  const explicito = emails(cabecera(m, "X-Failed-Recipients"));
  // Gmail delay notices omit X-Failed-Recipients. The preview names the failed address.
  const mencionados = emails(m.snippet ?? "");
  if (!(explicito.length ? explicito.includes(destinatario) : mencionados.includes(destinatario))) return null;
  const ms = Number(m.internalDate);
  if (!ms) return null;
  const propios = enviados.filter((e) => emails(cabecera(e, "From")).includes(organizador.toLowerCase()) &&
    emails(cabecera(e, "To")).includes(destinatario) && Number(e.internalDate) <= ms);
  const directo = ids(cabecera(m, "In-Reply-To"));
  const referencias = directo.length ? directo : ids(cabecera(m, "References")).slice(-1);
  const mismo = propios.find((e) => referencias.includes(cabecera(e, "Message-ID")));
  // If a reference is present, never fallback to a different message. With missing
  // references, accept only a same-thread notification within five minutes.
  if (referencias.length ? !mismo : !(m.threadId === hilo && propios.some((e) => ms - Number(e.internalDate) <= 300_000))) return null;
  const asunto = cabecera(m, "Subject");
  if (/^Delivery Status Notification \(Failure\)$/i.test(asunto)) return "rebote";
  if (/^Delivery Status Notification \(Delay\)$/i.test(asunto)) return "demora";
  if (/^Delivery Status Notification \(Success\)$/i.test(asunto)) return "entregado";
  return null;
}
export function decidirEntrega(avisos: GmailMeta[], enviados: GmailMeta[], correo: string, organizador: string, hilo: string): Entrega | null {
  // A verified permanent failure takes precedence over delayed or delivered
  // notifications for older messages, and clearing a hold remains manual.
  const estados = avisos.map((m) => avisoEntrega(m, enviados, correo, organizador, hilo));
  return estados.includes("rebote") ? "rebote" : estados.includes("demora") ? "demora" : estados.includes("entregado") ? "entregado" : null;
}
