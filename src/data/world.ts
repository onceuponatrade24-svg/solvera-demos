/** Original mini-stories. Keep catalog descriptions and pricing in soluciones.ts. */
export type Mission = {
  id: string; number: string; hook: string; situation: string; outcome: string;
  category: string; route: string; beats: [string,string,string]; poster: string; video: string; captions: string;
};

const mission = (id: string, number: string, hook: string, situation: string, outcome: string, category: string, beats: [string,string,string]): Mission => ({
  id, number, hook, situation, outcome, category, beats,
  route: id === "web" ? "/paginas-web" : `/demos/${id}`,
  poster: `/world/${id}.webp`, video: `/world/voz/${id}.mp4`, captions: `/world/voz/${id}.vtt`,
});

export const MISSIONS: Mission[] = [
  mission("asistente","02","Son las 11:47 PM. ¿Quién responde?","Un cliente escribe de noche y necesita una respuesta.","Atiende consultas, califica prospectos y pasa casos a tu equipo.","Ventas y clientes",["Un mensaje llega fuera de horario","La IA usa la información de tu negocio","El equipo recibe el contexto cuando hace falta"]),
  mission("web","01","¿Tu tienda cierra cuando tú duermes?","Un comprador busca un negocio desde su celular.","Un sitio con catálogo, contacto y tu propia marca.","Ventas y clientes",["Un cliente busca tu negocio","Encuentra tu página y explora tu oferta","Elige comprar o ponerse en contacto"]),
  mission("agenda","03","Dos citas. El mismo horario.","Reservas por chat y horarios que se cruzan.","Una agenda que muestra disponibilidad y confirma citas.","Ventas y clientes",["Un cliente abre tu enlace","Elige un servicio y un horario disponible","El sistema confirma y prepara recordatorios"]),
  mission("academia","07","¿Quién ya pagó su mensualidad?","Alumnos, horarios y cobros dispersos en varias listas.","Inscripciones, asistencia y pagos en un solo tablero.","Equipos y operación",["Registra a un alumno o socio","Consulta asistencia y mensualidades","Dirección ve saldos y seguimiento"]),
  mission("tablero","04","¿Quién tenía que hacer eso?","Tareas importantes se pierden entre conversaciones.","Cada pendiente tiene dueño, fecha y estado visible.","Equipos y operación",["Asigna una actividad y fecha","Tu equipo actualiza el avance","Dirección consulta el resumen"]),
  mission("procesos","05","¿Otra vez copiar la misma factura?","Facturas, pedidos y hojas ocupan tiempo de tu equipo.","Los datos se conectan y las excepciones quedan visibles.","Equipos y operación",["Llegan facturas y pedidos","Las reglas organizan los datos","El equipo recibe avisos para revisar excepciones"]),
  mission("sistema","06","Ventas y almacén no se ponen de acuerdo.","Ventas, compras y almacén necesitan hablar entre sí.","Toda tu empresa conectada en una aplicación a la medida.","Equipos y operación",["Almacén actualiza existencias","Ventas y compras trabajan sobre los mismos datos","Dirección consulta el estado de toda la operación"]),
].sort((a,b)=>a.number.localeCompare(b.number));
export const getMission = (id: string) => MISSIONS.find(m => m.id === id);
/** Corporate presentation visuals keep the original social series intact. */
export const PROFESSIONAL_STORIES: Mission[] = MISSIONS.map(m=>({
  ...m, poster:`/world/pro/${m.id}.webp`, video:`/world/pro/${m.id}.mp4`,
}));
export const getProfessionalStory = (id: string) => PROFESSIONAL_STORIES.find(m=>m.id===id);
