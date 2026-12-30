import { PAGINAS_WEB, SOLUCIONES, buscarSolucion } from "@/data/soluciones";
import { CLIENTES, MUESTRAS, PAQUETES } from "@/data/portafolio";
import { MISSIONS, getMission } from "@/data/world";
import { MENSAJE_DIAGNOSTICO, waLink } from "@/lib/whatsapp";

export type GuideChoice = { label: string; href?: string; ask?: string; external?: boolean };
export type GuideAnswer = { text: string; offer?: string; choices?: GuideChoice[] };
type TourStep = { title: string; tip: string };
export const CATALOG_IDS = MISSIONS.map(m => m.id);
const DIAGNOSTICO = { label: "Diagnóstico gratuito de 30 min ↗", href: waLink(MENSAJE_DIAGNOSTICO), external: true };
const IVA = "Precios publicados antes de IVA; el equipo confirma el alcance y la cotización final.";
const SOLUTIONS = MISSIONS.map(m => ({
  id: m.id,
  title: m.id === "web" ? PAGINAS_WEB.nombre : buscarSolucion(m.id)!.nombre,
  description: m.id === "web" ? PAGINAS_WEB.texto : buscarSolucion(m.id)!.queEs,
  price: m.id === "web" ? PAGINAS_WEB.precio : buscarSolucion(m.id)!.precio,
  route: m.route,
}));

export function guidePath(path: string | null): string | null {
  if (path === "/" || path === "/experiencia") return "home";
  if (path === "/paginas-web") return "web";
  const match = path?.match(/^\/demos\/([^/]+)$/);
  return match && SOLUCIONES.some(s => s.id === match[1]) ? match[1] : null;
}
export function offerName(id: string) { return SOLUTIONS.find(s => s.id === id)?.title ?? "todas las soluciones"; }
export function offerRoute(id: string) { return getMission(id)?.route ?? "/"; }
const openDemo = (id: string): GuideChoice => ({ label: "Pruébalo en el demo ↗", href: offerRoute(id) + "#demo-interactivo" });
const viewStory = (id: string): GuideChoice => ({ label: "Ver historia y detalles", href: offerRoute(id) });
const allChoices = (): GuideChoice[] => SOLUTIONS.map(s => ({ label: s.title, ask: s.title }));

export const GUIDE_TOURS: Record<string, TourStep[]> = {
  home: [
    { title:"Encuentra tu solución", tip:"Empieza por el problema que deseas resolver: vender en línea, responder mensajes, organizar citas o simplificar tu operación." },
    { title:"Mira una explicación", tip:"Elige «Ver explicación» en una tarjeta. En unos segundos verás el problema, la solución y su impacto en el negocio." },
    { title:"Pruébala tú mismo", tip:"Pulsa «Probar demo» para descubrir los flujos y seguir mi guía paso a paso. Después podemos ver qué conviene adaptar a tu empresa." },
  ],
  web: [
    { title:"Explora un caso en operación", tip:"En «Páginas que ya están trabajando», abre Gorilla Crown o cualquiera de los otros clientes para navegar su sitio y observar una solución real." },
    { title:"Compara los paquetes", tip:"Desplázate a «Paquetes y precios». Revisa la Web Básica, Web Intermedia y desarrollo a medida; cada opción detalla qué incluye, mantenimiento y plazo." },
    { title:"Ve tu giro desde otra perspectiva", tip:"En «Muestras por giro», elige un comercio, clínica, restaurante u otro tipo de negocio. Son ejemplos: una página real se adapta a tu marca." },
  ],
  asistente: [
    { title:"Elige un canal", tip:"Selecciona WhatsApp, Instagram, Facebook o TikTok. Observa cómo cambia la vista del chat." },
    { title:"Haz una pregunta", tip:"Toca una pregunta rápida o escribe como cliente en el cuadro «Mensaje» y pulsa Enviar. Mira tanto la respuesta como «Lo que ve el negocio»." },
    { title:"Pide atención humana", tip:"Pide hablar con una persona y observa cómo el asistente pasa la conversación al equipo con su contexto. Este chat es una simulación." },
  ],
  agenda: [
    { title:"Elige un negocio y servicio", tip:"Selecciona uno de los negocios de ejemplo; elige un servicio y observa su duración y precio." },
    { title:"Encuentra una hora libre", tip:"Elige un día y un horario disponible. El objetivo es mostrar cómo evitar citas cruzadas." },
    { title:"Revisa la confirmación", tip:"Revisa el formulario de tus datos. Si deseas recibir confirmaciones reales, tú decides si proporcionas tus datos y envías la cita; no necesitas hacerlo para explorar." },
  ],
  academia: [
    { title:"Elige tu giro", tip:"Selecciona Academia de música, Escuela de idiomas o Gimnasio / Pilates. El resumen cambia de acuerdo con el ejemplo." },
    { title:"Registra una inscripción", tip:"Abre «Inscripciones», elige una ficha de prospecto y pulsa «Confirmar inscripción» para ver cómo entra en el grupo. También puedes probar «+ Nueva inscripción» con datos ficticios." },
    { title:"Controla pagos y asistencia", tip:"En «Cobranza», selecciona un registro y pulsa «Registrar pago simulado» si está pendiente. Después, abre «Asistencia» y registra una clase. Vuelve al resumen; los indicadores se actualizan." },
  ],
  tablero: [
    { title:"Observa el plan de trabajo", tip:"Elige un área y fíjate en las actividades, personas y fechas. Puedes filtrar por persona o estado." },
    { title:"Actualiza una tarea", tip:"Abre una actividad y cambia su estado. Prueba también agregar una nueva a mano, por voz o pegando una lista de ejemplo." },
    { title:"Revisa los avances por perfil", tip:"Cambia el perfil de la vista y observa cómo se enfocan los pendientes, actividades terminadas y atrasadas de cada persona." },
  ],
  procesos: [
    { title:"Elige una fuente de información", tip:"Explora el correo, las páginas de proveedores y el plan de surtido. Lee las facturas y pedidos de ejemplo para alimentar el archivo de arribos." },
    { title:"Ajusta las reglas", tip:"Modifica los días de tránsito, aduana o colchón y observa cómo cambian las fechas calculadas." },
    { title:"Atiende las excepciones", tip:"Revisa los avisos para Compras y Almacén. Las excepciones quedan visibles para que tu equipo se enfoque en ellas." },
  ],
  sistema: [
    { title:"Entra en la operación", tip:"Explora Dirección y cambia al perfil de Almacén. En «Mis actividades», prueba un conteo de inventario de un pasillo ficticio." },
    { title:"Conecta las áreas", tip:"Cambia al perfil de Supervisor para revisar el reporte y luego a Ventas para crear una cotización de ejemplo." },
    { title:"Observa el panorama general", tip:"Regresa al perfil de Dirección; revisa los indicadores y pregunta algo al asistente del sistema. Cada perfil usa los datos de la misma operación." },
  ],
};

const aliases: Record<string,string[]> = {
 web: ["pagina web","paginas web","pagina","sitio","web","ecommerce","e-commerce","tienda en linea","tienda online","tienda virtual","ventas online","venta online","ventas en linea","vender en linea","catalogo","carrito","portafolio","hosting","landing page","web basica","web intermedia"],
 asistente: ["asistente","chatbot","chatbots","bot","bots","whatsapp","instagram","facebook","tiktok","mensajes","redes sociales","responder","contestar","atencion al cliente","consultas"],
 agenda: ["agenda","citas","reservas","reservar","reservacion","horarios libres","recordatorios de citas","consultorio","dentista","estetica","car wash","no show"],
 academia: ["academia","academias","escuela","escuelas","idiomas","gimnasio","gimnasios","pilates","alumnos","mensualidades","inscripciones","asistencia","socios","colegiaturas","gestion academica","gestion escolar"],
 tablero: ["organizador","proyectos","proyecto","tareas","pendientes","actividades","responsables","plan de trabajo","kanban","tablero","seguimiento de equipo"],
 procesos: ["procesos","facturas","factura","arribos","proveedores","correos","excel","captura","capturar","reportes","automatizar datos","tareas repetitivas","reglas","surtido"],
 sistema: ["sistema operativo","erp","crm","inventario","almacen","compras","operacion","operaciones","cotizaciones","permisos","modulos","sistema integral","app de empresa","gestion empresarial","gestion de operaciones"],
};
function norm(s: string) { return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9\s-]/g," ").replace(/\s+/g," ").trim(); }
function has(text: string, term: string) { return (` ${text} `).includes(` ${term} `); }
function rank(text: string) {
  return Object.entries(aliases).map(([id, words]) => ({id, score:words.reduce((n,w)=>n+(has(text,w)?(w.includes(" ")?5:3):0),0)})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score);
}
function packageText(p: typeof PAQUETES[number]) {
  return `${p.nombre}: ${p.precio} (${p.notaPrecio}). Mantenimiento: ${p.mantenimiento}. ${p.tiempo}.\n${p.texto}`;
}
function price(id: string): string {
  if (id === "web") return PAQUETES.map(packageText).join("\n\n") + "\n\n" + IVA;
  const s = buscarSolucion(id);
  return s ? `${s.nombre}: ${s.precio}. ${s.notaPrecio}.\n${IVA}` : "";
}
function info(id: string): GuideAnswer {
  if(id==="web") return {offer:id,text:`¡Buen punto de partida! ${PAGINAS_WEB.texto} La Web Básica presenta y contacta, la Intermedia añade catálogo y pedidos, y la opción a medida se adapta a operaciones más complejas. ${price(id)}`, choices:[openDemo(id),DIAGNOSTICO]};
  const s=buscarSolucion(id)!;
  return {offer:id,text:`${s.queEs}\n\nEs ideal para: ${s.paraQuien}\n\n${s.pruebalo}`,choices:[openDemo(id),{label:"Ver precio",ask:`¿Cuánto cuesta ${s.nombre}?`},DIAGNOSTICO]};
}
export function guideWelcome(route: string): GuideAnswer {
  if(route==="home") return {text:"¡Hola! Soy Solverín, tu guía de Solvera Labs. Vamos al grano: dime qué quieres mejorar en tu negocio y te llevo al demo adecuado. También puedo acompañarte paso a paso.",choices:[{label:"Quiero vender más fácil",ask:"Necesito una tienda en línea"},{label:"Pierdo mensajes de clientes",ask:"Necesito un asistente de WhatsApp"},{label:"Quiero organizar mi operación",ask:"Ver todas las soluciones"},{label:"Ver todas las soluciones",ask:"Ver todas las soluciones"}]};
  const s=buscarSolucion(route);
  return {offer:route,text:`¡Qué bien que llegaste a ${offerName(route)}! ${s?.queEs ?? "Aquí puedes explorar los sitios de clientes, 23 muestras de giros y los paquetes disponibles."}\n\nTe puedo explicar los precios, mostrarte los pasos o resolver una duda del catálogo.`,choices:[{label:"¿Cuánto cuesta?",ask:"¿Cuánto cuesta?"},{label:"¿Qué incluye?",ask:"¿Qué incluye?"},openDemo(route)]};
}

export function guideReply(input: string, route: string, lastOffer?: string): GuideAnswer {
  const q=norm(input);
  const ranks=rank(q);
  const explicit=ranks[0]?.id;
  const id=explicit ?? lastOffer ?? (route==="home" ? undefined : route);
  if (!q) return guideWelcome(route);
  if (/\b(hola|buenos dias|buenas tardes|buenas noches)\b/.test(q) && q.split(" ").length <= 4) return guideWelcome(route);
  if (/\b(gracias|perfecto|excelente)\b/.test(q) && q.split(" ").length<=4) return {text:"¡Con gusto! Si quieres, probamos otra solución o afinamos qué necesita tu negocio.",offer:id,choices:[{label:"Ver soluciones",ask:"Ver todas las soluciones"},DIAGNOSTICO]};
  if (/\b(diagnostico|asesor humano|persona real|hablar con alguien|hablar con una persona|hablar con un humano|hablar con un asesor|contactar|contacto|cotizame|quiero cotizar|asesoria)\b/.test(q)) return {text:"El siguiente paso sería un diagnóstico gratuito de 30 minutos. El equipo revisa tu operación y define contigo alcance, tiempos y cotización. Puedes abrir WhatsApp con un mensaje preparado; tú decides si lo envías.",offer:id,choices:[id&&id!=="web"?{label:"Consultar esta solución ↗",href:waLink(buscarSolucion(id)!.whatsapp),external:true}:DIAGNOSTICO,DIAGNOSTICO].filter((c,i,a)=>a.findIndex(x=>x.label===c.label)===i)};
  if (/\b(marketing|ugc|seo|sem|redaccion|videos|video publicitario|aplicacion movil|aplicaciones moviles|app movil|apps moviles|anuncios|publicidad)\b/.test(q) && !/\b(ver video|ver videos|historia|historias animadas)\b/.test(q)) return {text:"Podemos revisar ese tipo de proyecto con el equipo. No hay un paquete de esa categoría publicado en este catálogo, así que prefiero no inventarte precio, plazo ni alcance. Cuéntanos qué necesitas en el diagnóstico.",choices:[DIAGNOSTICO]};
  if (/\b(todas las soluciones|todos los servicios|servicios ofrecen|que servicios hacen|que servicios tienen|que servicios ofrecen|que ofrecen|que venden|catalogo completo|todas las opciones|ver soluciones)\b/.test(q)) return {text:"Estas son las siete soluciones publicadas. Selecciona la que se parezca a tu necesidad; te explico cómo trabaja y qué puedes probar.",choices:allChoices()};
  if ((/\b(opciones de operacion|organizar mi operacion|no se que necesito|por donde empiezo)\b/.test(q)) || (/\b(que me recomiendas|que solucion necesito|cual conviene)\b/.test(q) && !explicit)) return {text:"Yo empezaría por el cuello de botella: ¿mensajes que se pierden, citas, alumnos y cobros, pendientes del equipo, capturas repetitivas, inventario o presencia web? Elige uno, y nos enfocamos en la solución adecuada.",choices:allChoices()};
  if (/\b(no quiero pagar mensualidad|sin mensualidad|sin costo mensual|solo pago unico|pago unico)\b/.test(q) && !explicit) return {text:`El catálogo indica que ${offerName("tablero")} cuesta ${price("tablero")}\n\n${offerName("procesos")}: ${buscarSolucion("procesos")!.precio}; ${buscarSolucion("procesos")!.notaPrecio}. ${IVA}`,choices:[viewStory("tablero"),{label:"Ver automatización de procesos",href:offerRoute("procesos")},DIAGNOSTICO]};
  if (/\b(iva|facturacion|factura fiscal|pueden facturar|necesito factura)\b/.test(q)) return {text:IVA,offer:explicit==="procesos"?undefined:id,choices:[DIAGNOSTICO]};
  if (/\b(integra|integrar|integracion|conecta|conectar|conectan|compatible|compatibilidad|sincroniza|sincronizar)\b/.test(q) && /\b(shopify|salesforce|sap|odoo|oracle|quickbooks|mercado libre|amazon|dropi|stripe|paypal|mercadopago|google calendar|outlook|hubspot|contpaqi|zoho|wordpress)\b/.test(q)) return {offer:id,text:"No veo esa conexión específica confirmada en el alcance publicado. Revisemos qué datos deben sincronizarse y si la integración es viable antes de comprometerla.",choices:id?[viewStory(id),DIAGNOSTICO]:[DIAGNOSTICO]};
  if (/\b(diferencia|vs|versus|comparar|comparacion|cual es mejor)\b/.test(q) && ranks.length>1) {
    const compare=ranks.slice(0,2).map(r=>SOLUTIONS.find(s=>s.id===r.id)!);
    return {text:compare.map(s=>`${s.title}: ${s.description}\n${price(s.id)}`).join("\n\n") + "\n\nElegiría con base en el problema que quieres resolver primero.",choices:compare.map(s=>({label:s.title,href:s.route})).concat([DIAGNOSTICO])};
  }
  if (/\b(precio|precios|cuanto|cuesta|costos|costo|costara|mensualidad|mensual|pago|pesos|cotizacion|inversion|caro)\b/.test(q) && !/\b(alumno|alumnos|colegiatura|colegiaturas|cuanto tiempo|plazo|tiempo de entrega|implementacion|tarda|listo|entrega)\b/.test(q)) {
    if(!id) return {text:"Claro. Cada solución tiene un precio y modalidad distintos. ¿Cuál te interesa?",choices:allChoices()};
    if(id==="web") {
      const p=has(q,"basica")?PAQUETES[0]:has(q,"intermedia")?PAQUETES[1]:has(q,"a medida")?PAQUETES[2]:null;
      return {offer:id,text:p?packageText(p)+"\n"+IVA:price(id),choices:[viewStory(id),DIAGNOSTICO]};
    }
    return {offer:id,text:price(id),choices:[viewStory(id),DIAGNOSTICO]};
  }
  if (/\b(ejemplos|casos reales|casos|clientes reales|quien usa|portafolio|muestras|demostracion real)\b/.test(q)) {
    if(id==="web" || !id) return {offer:"web",text:`En el portafolio hay ${CLIENTES.length} páginas de clientes publicados: ${CLIENTES.map(c=>c.nombre).join(", ")}; además, ${MUESTRAS.length} muestras por giro. Las muestras son ficticias, no clientes reales.`,choices:[openDemo("web")]};
    const s=buscarSolucion(id)!;
    return {offer:id,text:s.caso?`${s.caso.etiqueta} ${s.caso.texto}`:"Este es un ejemplo de demostración. No tengo un caso real confirmado en el catálogo para esta solución.",choices:[openDemo(id),DIAGNOSTICO]};
  }
  if (/\b(cuanto tiempo|plazo|tiempo de entrega|implementacion|tarda|listo|entrega)\b/.test(q)) {
    if(id==="web")return {offer:id,text:PAQUETES.map(p=>`${p.nombre}: ${p.tiempo}`).join("\n")+". El alcance a medida lo confirma el equipo.",choices:[viewStory(id),DIAGNOSTICO]};
    if(id==="asistente")return {offer:id,text:buscarSolucion(id)!.notaPrecio+". El equipo valida el alcance antes de empezar.",choices:[viewStory(id),DIAGNOSTICO]};
    return {offer:id,text:"El catálogo no fija un plazo específico para esa implementación. Depende de los módulos, conexiones y datos necesarios. El equipo lo confirma en el diagnóstico.",choices:[DIAGNOSTICO]};
  }
  if(id && /\b(incluye|funciona|caracteristicas|modulos|como uso|como usar|que hace|que es|para quien|capacidades|puede hacer|integra|integrar)\b/.test(q)) {
    // For requested third-party integrations or features not confirmed, defer rather than imply availability.
    if (/\b(integra|integrar|conecta|conectar|compatible|compatibilidad)\b/.test(q) && /\b(shopify|salesforce|sap|odoo|oracle|quickbooks|mercado libre|amazon|dropi|stripe|paypal|mercadopago)\b/.test(q)) {
      return {offer:id,text:"No veo esa conexión específica confirmada en el alcance publicado. Revisemos qué datos deben sincronizarse y si la integración es viable antes de comprometerla.",choices:[viewStory(id),DIAGNOSTICO]};
    }
    if(id==="web")return {offer:id,text:PAQUETES.map(p=>`${p.nombre}\n• ${p.incluye.join("\n• ")}`).join("\n\n"),choices:[openDemo(id),DIAGNOSTICO]};
    const s=buscarSolucion(id)!;
    return {offer:id,text:`${s.queEs}\n\nIncluye:\n• ${s.incluye.join("\n• ")}\n\nCómo funciona:\n${s.comoFunciona.map((x,i)=>`${i+1}. ${x}`).join("\n")}`,choices:[openDemo(id),DIAGNOSTICO]};
  }
  if (/\b(datos reales|prueba|simulacion|simulado|seguro|privacidad|guardar datos|cobro real)\b/.test(q)) return {offer:id,text:"Los ejemplos usan datos y negocios ficticios. Algunas acciones son simuladas; en el demo de agenda, la confirmación puede enviarse realmente si tú completas y envías el formulario. No hace falta proporcionar datos reales para explorar la guía.",choices:id?[openDemo(id)]:allChoices()};
  if(explicit) {
    if(ranks.length>1 && ranks[0].score===ranks[1].score && !has(q, norm(offerName(explicit)))) return {text:"Veo dos necesidades posibles. ¿Cuál quieres atacar primero? Si hace falta, tu empresa puede evaluar una combinación en el diagnóstico.",choices:ranks.slice(0,3).map(r=>({label:offerName(r.id),ask:offerName(r.id)}))};
    return info(explicit);
  }
  if(/\b(probar|demostrar|demo|historia|recorrido)\b/.test(q) && id) return {offer:id,text:"¡Vamos a la práctica! Abre el demo y usa mi recorrido guiado. Tú conservas el control de las acciones.",choices:[openDemo(id)]};
  return {offer:id,text:"No quiero darte una respuesta al tanteo. Soy una guía basada en el catálogo publicado de Solvera Labs; puedo orientarte sobre soluciones, pasos, ejemplos y precios. Si buscas un requisito específico, el equipo lo revisa en el diagnóstico.",choices:[{label:"Ver todas las soluciones",ask:"Ver todas las soluciones"},DIAGNOSTICO]};
}
