/*
 * Prospectos Solvera: empresas que la búsqueda diaria encuentra y a las que se les escribe.
 * Se usa en el servidor y en el navegador.
 */

export const META_PROSPECTOS = 10_000;

export type Prospecto = {
  id: string;
  fecha: string; // fecha en que se encontró, AAAA-MM-DD
  empresa: string;
  giro: string;
  ciudad: string;
  sitio: string;
  telefono: string;
  correo: string;
  contacto: string; // nombre y puesto, si es público
  redes: string;
  senal: string; // por qué encaja
  solucion: string; // solución Solvera sugerida
  fuente: string;
  // Seguimiento
  estatus: Estatus;
  variante: string; // versión del correo que se le mandó
  paso: number; // 0 = sin correo, 1 a 4 = último correo de la secuencia enviado
  enviado: string; // fecha del correo 1
  ultimoEnvio: string;
  respondio: string; // fecha de respuesta
  notas: string;
  hilo: string; // hilo de Gmail del correo 1
  mensajeId: string; // Message-ID del correo 1, para que los seguimientos vayan en el mismo hilo
  cambio: string;
};

export type Estatus =
  | "nuevo"
  | "sin-correo"
  | "en-secuencia"
  | "respondio"
  | "interesado"
  | "llamada"
  | "cliente"
  | "no-interesa"
  | "demora"
  | "rebote"
  | "baja";

export const ESTATUS: { id: Estatus; nombre: string; color: string }[] = [
  { id: "nuevo", nombre: "Nuevo (sin escribir)", color: "#787878" },
  { id: "sin-correo", nombre: "Sin correo público", color: "#b45309" },
  { id: "en-secuencia", nombre: "Correo enviado", color: "#2563eb" },
  { id: "respondio", nombre: "Respondió", color: "#7c3aed" },
  { id: "interesado", nombre: "Interesado", color: "#0f8a4f" },
  { id: "llamada", nombre: "Videollamada agendada", color: "#0f8a4f" },
  { id: "cliente", nombre: "Cliente", color: "#ff6a00" },
  { id: "no-interesa", nombre: "No le interesa", color: "#d93025" },
  { id: "demora", nombre: "Entrega demorada (pausa)", color: "#b45309" },
  { id: "rebote", nombre: "Correo rebotó", color: "#d93025" },
  { id: "baja", nombre: "Pidió no recibir más", color: "#d93025" },
];

export const ESTATUS_IDS = ESTATUS.map((e) => e.id);

/** Versiones de correo que se van a comparar para saber cuál funciona. */
export const VARIANTES: { id: string; nombre: string; asunto: string }[] = [
  { id: "A", nombre: "A · El problema y el demo", asunto: "¿citas por WhatsApp en [Empresa]?" },
  { id: "B", nombre: "B · Pregunta corta", asunto: "pregunta rápida sobre [Empresa]" },
  { id: "C", nombre: "C · Dato de ahorro de tiempo", asunto: "una hora diaria en [Empresa]" },
];

/** Cuenta como "le escribimos" (para calcular porcentajes por versión de correo). */
export const ESCRITOS: Estatus[] = ["en-secuencia", "respondio", "interesado", "llamada", "cliente", "no-interesa", "demora", "rebote", "baja"];
export const RESPONDIERON: Estatus[] = ["respondio", "interesado", "llamada", "cliente", "no-interesa", "baja"];
export const INTERESADOS: Estatus[] = ["interesado", "llamada", "cliente"];
export const LLAMADAS: Estatus[] = ["llamada", "cliente"];

const sinAcentos = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Identificador estable: nombre de la empresa + ciudad, sin acentos ni signos. */
export function idDe(empresa: string, ciudad: string) {
  const base = (s: string) => sinAcentos(s).replace(/\(.*?\)/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `${base(empresa)}__${base(ciudad).split("-")[0] || "mx"}`.slice(0, 160);
}
