import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { comando, hayBase } from "@/lib/prospectos/servidor";

/*
 * Reuniones de Google Meet para Clientes Comercializadora TRD.
 *
 * La reunión se crea en el calendario de Dirección (organizador), con Edgar como invitado,
 * y se le activa la transcripción automática. Así el transcript queda en el Drive de Dirección
 * y Google le manda a Dirección el aviso cuando está listo.
 *
 * Variables en Vercel (nunca en el código):
 *   GOOGLE_AGENDA_CLIENT_ID / GOOGLE_AGENDA_CLIENT_SECRET  → cliente OAuth del proyecto de Google Cloud
 *
 * El permiso de Dirección se obtiene una vez en /api/santiago/google/conectar y se guarda cifrado en la base
 * (GOOGLE_AGENDA_TOKEN en Vercel sigue sirviendo si no hay uno guardado).
 *
 *   AGENDA_ORGANIZADOR (opcional)                          → por defecto direccion@solveralabs.com.mx
 *   AGENDA_VENDEDOR (opcional)                             → por defecto edgar.romero@solveralabs.com.mx
 */

export const ORGANIZADOR = (process.env.AGENDA_ORGANIZADOR || "direccion@solveralabs.com.mx").toLowerCase();
export const VENDEDOR = (process.env.AGENDA_VENDEDOR || "edgar.romero@solveralabs.com.mx").toLowerCase();

export const ALCANCES = [
  "openid",
  "email",
  "https://www.googleapis.com/auth/calendar.events",
  "https://www.googleapis.com/auth/meetings.space.settings",
  // Prospectos Solvera: enviar la secuencia de correos desde Dirección y ver si respondieron.
  "https://www.googleapis.com/auth/gmail.send",
  "https://www.googleapis.com/auth/gmail.readonly",
  // Hoja de respaldo de prospectos: solo archivos que crea este tablero.
  "https://www.googleapis.com/auth/drive.file",
];

export function cliente() {
  const id = process.env.GOOGLE_AGENDA_CLIENT_ID;
  const secreto = process.env.GOOGLE_AGENDA_CLIENT_SECRET;
  return id && secreto ? { id, secreto } : null;
}

/* ---------- permiso guardado (cifrado con el secreto del cliente de Google, que solo está en Vercel) ---------- */

const CLAVE_PERMISO = "google:permiso";
const llavePermiso = (secreto: string) => createHash("sha256").update(`permiso-google:${secreto}`).digest();

export async function guardarPermiso(refresh: string) {
  const c = cliente();
  if (!c || !hayBase()) throw new Error("Falta la base o las llaves de Google.");
  const iv = randomBytes(12);
  const x = createCipheriv("aes-256-gcm", llavePermiso(c.secreto), iv);
  const datos = Buffer.concat([x.update(refresh, "utf8"), x.final()]);
  await comando(["SET", CLAVE_PERMISO, [iv, x.getAuthTag(), datos].map((b) => b.toString("base64url")).join(".")]);
  cacheAcceso = null;
}

async function permiso(): Promise<string> {
  const c = cliente();
  if (!c) return "";
  if (hayBase()) {
    try {
      const [iv, sello, datos] = String((await comando(["GET", CLAVE_PERMISO])) ?? "").split(".").map((s) => Buffer.from(s, "base64url"));
      if (datos) {
        const d = createDecipheriv("aes-256-gcm", llavePermiso(c.secreto), iv);
        d.setAuthTag(sello);
        return Buffer.concat([d.update(datos), d.final()]).toString("utf8");
      }
    } catch {}
  }
  return process.env.GOOGLE_AGENDA_TOKEN ?? "";
}

export async function hayGoogle() {
  return !!(await permiso());
}

export const redireccion = (origen: string) => `${origen}/api/santiago/google/callback`;

let cacheAcceso: { token: string; vence: number } | null = null;

async function tokenDeAcceso(): Promise<string> {
  if (cacheAcceso && cacheAcceso.vence > Date.now() + 60_000) return cacheAcceso.token;
  const c = cliente();
  const refresh = await permiso();
  if (!c || !refresh) throw new Error("Google no está conectado.");
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: c.id,
      client_secret: c.secreto,
      refresh_token: refresh,
      grant_type: "refresh_token",
    }),
    cache: "no-store",
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.access_token) throw new Error("Google rechazó la conexión. Hay que volver a conectar la cuenta de Dirección.");
  cacheAcceso = { token: d.access_token, vence: Date.now() + (d.expires_in ?? 3000) * 1000 };
  return cacheAcceso.token;
}

export async function google(url: string, init: RequestInit = {}) {
  const token = await tokenDeAcceso();
  const r = await fetch(url, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...(init.headers ?? {}) },
    cache: "no-store",
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d?.error?.message || `Google respondió ${r.status}`);
  return d;
}

export type DatosReunion = {
  titulo: string;
  descripcion: string;
  /** "AAAA-MM-DDTHH:mm", hora de la Ciudad de México */
  inicio: string;
  minutos: number;
};

export type Reunion = { meet: string; evento: string; transcripcion: boolean; aviso?: string };

const CAL = "https://www.googleapis.com/calendar/v3/calendars/primary/events";

/** Crea el evento con Google Meet, invita a Edgar y activa la transcripción automática. */
export async function crearReunion(d: DatosReunion): Promise<Reunion> {
  const [fecha, hora] = d.inicio.split("T");
  const inicio = new Date(`${fecha}T${hora}:00-06:00`);
  const fin = new Date(inicio.getTime() + d.minutos * 60_000);
  const local = (x: Date) => new Date(x.getTime() - 6 * 3600_000).toISOString().slice(0, 19);

  const invitados = [VENDEDOR].filter((x) => x && x !== ORGANIZADOR).map((email) => ({ email }));
  let ev = await google(`${CAL}?conferenceDataVersion=1&sendUpdates=all`, {
    method: "POST",
    body: JSON.stringify({
      summary: d.titulo,
      description: d.descripcion,
      start: { dateTime: local(inicio), timeZone: "America/Mexico_City" },
      end: { dateTime: local(fin), timeZone: "America/Mexico_City" },
      attendees: invitados,
      guestsCanModify: false,
      conferenceData: {
        createRequest: { requestId: `trd-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, conferenceSolutionKey: { type: "hangoutsMeet" } },
      },
      reminders: { useDefault: true },
    }),
  });

  // A veces Google tarda un momento en armar la sala de Meet.
  for (let i = 0; i < 5 && !ev.hangoutLink; i++) {
    await new Promise((r) => setTimeout(r, 800));
    ev = await google(`${CAL}/${encodeURIComponent(ev.id)}`);
  }
  const meet: string = ev.hangoutLink ?? "";
  const salida: Reunion = { meet, evento: ev.htmlLink ?? "", transcripcion: false };
  const codigoSala: string = ev.conferenceData?.conferenceId ?? meet.split("/").pop() ?? "";
  if (!codigoSala) {
    salida.aviso = "La reunión se creó, pero Google no regresó la liga de Meet. Revísala en el calendario.";
    return salida;
  }

  try {
    const sala = await google(`https://meet.googleapis.com/v2/spaces/${encodeURIComponent(codigoSala)}`);
    await google(
      `https://meet.googleapis.com/v2/${sala.name}?updateMask=config.artifactConfig.transcriptionConfig.autoTranscriptionGeneration`,
      {
        method: "PATCH",
        body: JSON.stringify({ config: { artifactConfig: { transcriptionConfig: { autoTranscriptionGeneration: "ON" } } } }),
      },
    );
    salida.transcripcion = true;
  } catch (e) {
    salida.aviso = `La reunión quedó creada, pero no pude activar la transcripción automática (${
      e instanceof Error ? e.message : "error de Google"
    }). Actívala en el evento: Opciones de videollamada → Grabación y transcripción.`;
  }
  return salida;
}
