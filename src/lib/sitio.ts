/*
 * Dirección pública del sitio, para las ligas que van en los correos.
 * SITIO_URL (opcional) gana; si no, se usa el dominio de producción que da Vercel.
 */
const dominio = process.env.VERCEL_PROJECT_PRODUCTION_URL;
export const SITIO = (process.env.SITIO_URL || (dominio ? `https://${dominio}` : "https://solvera-demos-one.vercel.app")).replace(/\/$/, "");
