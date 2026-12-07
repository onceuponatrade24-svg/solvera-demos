/*
 * Textos de la secuencia de 4 correos (estrategia de correo en frío de Solvera).
 * Se arma un texto según el giro del prospecto y la versión (A, B o C) del primer correo.
 * Texto simple, un solo enlace (el demo del giro) y opción de baja.
 */
import type { Prospecto } from "./tipos";

const SITIO = "https://solvera-demos.vercel.app";
export const TELEFONO_FIRMA = "33 1074 2087";

type Giro = {
  clave: string;
  demo: string;
  problema: string; // párrafo del dolor
  solucion: string; // qué hacemos
  dato: string; // correo 2
  extra: { texto: string; demo: string }; // correo 3
  tema: string; // "citas", "pedidos"... para el correo 4
};

const GIROS: (Giro & { palabras: RegExp })[] = [
  {
    clave: "salud",
    palabras: /dental|dentist|odont|cl[ií]nica|consultorio|m[eé]dic|fisio|nutri|psic|ortodon|veterin|laborator/i,
    demo: "/demos/agenda",
    problema:
      "En muchas clínicas pasa lo mismo: mensajes que llegan de noche y nadie contesta, pacientes que no llegan y la recepción confirmando citas a mano.",
    solucion:
      "En Solvera Labs armamos una agenda que confirma y recuerda citas sola, y un asistente que contesta mensajes las 24 horas.",
    dato: "en una clínica con 15 citas al día, la recepción pasa cerca de una hora diaria solo confirmando por WhatsApp. Con recordatorios automáticos esa hora se libera y bajan las inasistencias.",
    extra: {
      texto:
        "Además de la agenda, tenemos un asistente que contesta en WhatsApp, Instagram y Messenger con la información de su negocio: precios, horarios y ubicación. Si la persona quiere cita, la agenda ahí mismo.",
      demo: "/demos/asistente",
    },
    tema: "citas o mensajes",
  },
  {
    clave: "belleza",
    palabras: /spa|est[eé]tica|sal[oó]n|barber|u[ñn]as|belleza|masaj|peluquer|canina|grooming|lashes|cejas/i,
    demo: "/demos/asistente",
    problema: "Muchas clientas preguntan precios por Instagram o WhatsApp y se van con otro negocio si nadie contesta pronto.",
    solucion:
      "En Solvera Labs armamos un asistente que contesta mensajes las 24 horas con sus precios y horarios, y agenda la cita ahí mismo.",
    dato: "un negocio que recibe 30 mensajes al día pierde varias citas solo por contestar tarde en la noche o en fin de semana. Un asistente automático las atiende al momento.",
    extra: {
      texto: "Además del asistente, tenemos una agenda que confirma y recuerda las citas sola, para que no se le pierdan clientas que no llegan.",
      demo: "/demos/agenda",
    },
    tema: "citas o mensajes",
  },
  {
    clave: "autos",
    palabras: /taller|autolav|car ?wash|lavado|auto|mec[aá]nic|llanta|hojalat|detall|refacci/i,
    demo: "/demos/agenda",
    problema: "En muchos talleres y autolavados los clientes llaman para preguntar si su auto ya está listo y las citas se anotan en libreta.",
    solucion:
      "En Solvera Labs armamos una agenda en línea que confirma citas y avisa sola al cliente cuando su auto está listo.",
    dato: "un taller que atiende 20 autos al día recibe decenas de llamadas solo para preguntar \"¿ya está mi carro?\". Con avisos automáticos esas llamadas casi desaparecen.",
    extra: {
      texto: "Además de la agenda, tenemos un asistente que contesta en WhatsApp con precios, horarios y ubicación, y agenda la cita ahí mismo.",
      demo: "/demos/asistente",
    },
    tema: "citas y avisos",
  },
  {
    clave: "comercio",
    palabras: /distribu|comerciali|mayorist|import|export|log[ií]stic|almac[eé]n|abarrot|ferreter|proveedor|industria/i,
    demo: "/demos/procesos",
    problema: "En muchas distribuidoras los arribos y pedidos llegan por correo y portales, se capturan a mano en Excel y Almacén se entera tarde.",
    solucion: "En Solvera Labs automatizamos ese proceso: el archivo se arma solo y avisa a Compras y Almacén.",
    dato: "capturar arribos y pedidos a mano se lleva fácilmente 1 o 2 horas diarias de una persona, y los errores se notan hasta que falta mercancía.",
    extra: {
      texto: "También hacemos un sistema operativo donde cada área (ventas, compras, almacén, dirección) trabaja en un solo lugar y el director ve todo en una pantalla.",
      demo: "/demos/sistema",
    },
    tema: "pedidos y procesos",
  },
  {
    clave: "despacho",
    palabras: /despach|contab|contador|abogad|legal|notar|inmobili|bienes ra[ií]ces|seguros|agencia|consultor/i,
    demo: "/demos/tablero",
    problema: "En muchos despachos los pendientes de clientes están repartidos entre correo, WhatsApp y Excel, sin saber quién lleva qué.",
    solucion: "En Solvera Labs armamos un tablero donde cada pendiente tiene responsable y fecha, y todos ven en qué va.",
    dato: "cuando los pendientes viven en el correo y en WhatsApp, se pierden fácilmente 3 o 4 horas a la semana solo preguntando \"¿en qué quedó esto?\".",
    extra: {
      texto: "También tenemos un asistente que contesta en WhatsApp las preguntas repetidas de sus clientes (requisitos, horarios, estatus) las 24 horas.",
      demo: "/demos/asistente",
    },
    tema: "pendientes de clientes",
  },
  {
    clave: "escuela",
    palabras: /escuela|colegio|academia|gimnas|gym|crossfit|yoga|danza|idiomas|club|curso|kinder|guarder/i,
    demo: "/demos/asistente",
    problema: "En muchas escuelas y gimnasios se repiten todo el día las mismas preguntas por WhatsApp: precios, horarios, inscripciones y pagos.",
    solucion:
      "En Solvera Labs armamos un asistente que contesta esas preguntas las 24 horas y un tablero para llevar inscripciones y cobranza en un solo lugar.",
    dato: "contestar las mismas dudas por WhatsApp se lleva fácilmente una hora diaria de recepción, y en temporada de inscripciones mucho más.",
    extra: {
      texto: "También tenemos un tablero donde se ven inscripciones, pagos pendientes y seguimiento de cada alumno o socio.",
      demo: "/demos/tablero",
    },
    tema: "mensajes e inscripciones",
  },
];

const GENERAL: Giro = {
  clave: "general",
  demo: "/demos/asistente",
  problema: "En muchos negocios los mensajes de clientes llegan por WhatsApp a toda hora y se contestan cuando se puede, y varias tareas se hacen a mano en Excel.",
  solucion: "En Solvera Labs automatizamos eso: un asistente que contesta mensajes las 24 horas y herramientas que hacen solas las tareas repetidas.",
  dato: "en una PyME típica se van entre 1 y 2 horas diarias en tareas repetidas que se pueden automatizar.",
  extra: {
    texto: "También hacemos un sistema operativo donde cada área trabaja en un solo lugar y el director ve todo en una pantalla.",
    demo: "/demos/sistema",
  },
  tema: "mensajes y tareas repetidas",
};

export function giroDe(p: Pick<Prospecto, "giro" | "solucion">): Giro {
  return GIROS.find((g) => g.palabras.test(p.giro)) ?? GENERAL;
}

export type Firma = { nombre: string; puesto: string };

function saludo(p: Prospecto) {
  const nombre = p.contacto.split(/[,(·-]/)[0].trim().split(/\s+/)[0];
  return nombre && nombre.length > 1 && !/equipo|contacto|info/i.test(nombre) ? `Hola, ${nombre}:` : `Hola, equipo de ${p.empresa}:`;
}

const BAJA = "Si prefiere no recibir más correos míos, responda \"baja\" y no le vuelvo a escribir.";

function pie(f: Firma) {
  return `${f.nombre}\n${f.puesto} · Solvera Labs\nWhatsApp ${TELEFONO_FIRMA}`;
}

/** Texto de un correo de la secuencia. paso = 1 a 4. */
export function armarCorreo(p: Prospecto, paso: number, variante: string, f: Firma): { asunto: string; cuerpo: string } {
  const g = giroDe(p);
  const demo = `${SITIO}${g.demo}`;
  const s = saludo(p);
  if (paso === 1) {
    const asuntos: Record<string, string> = {
      A: g.clave === "salud" || g.clave === "autos" ? `¿citas por WhatsApp en ${p.empresa}?` : `¿${g.tema} en ${p.empresa}?`,
      B: `pregunta rápida sobre ${p.empresa}`,
      C: `una hora diaria en ${p.empresa}`,
    };
    const apertura: Record<string, string> = {
      A: `Vi ${p.empresa} y le escribo por algo que vemos seguido en su giro.`,
      B: `Una pregunta rápida: ¿cómo manejan hoy en ${p.empresa} los ${g.tema}?`,
      C: `Le escribo porque ${g.dato}`,
    };
    const v = asuntos[variante] ? variante : "A";
    return {
      asunto: asuntos[v],
      cuerpo: [
        s,
        apertura[v],
        v === "C" ? "" : g.problema,
        `${g.solucion} Lo puede probar aquí en 1 minuto, sin registrarse: ${demo}`,
        `¿Le interesaría una videollamada de 20 minutos para ver si algo así le ahorra tiempo en ${p.empresa}?`,
        `Saludos,\n${pie(f)}`,
        BAJA,
      ]
        .filter(Boolean)
        .join("\n\n"),
    };
  }
  if (paso === 2) {
    return {
      asunto: "",
      cuerpo: [
        s,
        `Le comparto un dato rápido: ${g.dato}`,
        "Si me dice cómo lo hacen hoy, le digo en una llamada de 20 minutos qué parte se puede automatizar y cuánto tiempo ahorraría. Sin compromiso.",
        "¿Le queda bien esta semana?",
        f.nombre,
      ].join("\n\n"),
    };
  }
  if (paso === 3) {
    return {
      asunto: "",
      cuerpo: [
        `${s.replace(/:$/, ",")} una idea más:`,
        g.extra.texto,
        `Aquí lo puede ver funcionando: ${SITIO}${g.extra.demo}`,
        "Si no es buen momento, dígame y no le vuelvo a escribir sobre esto.",
        f.nombre,
      ].join("\n\n"),
    };
  }
  return {
    asunto: "",
    cuerpo: [
      s,
      "No quiero llenarle la bandeja, así que este es mi último correo.",
      `Si más adelante quiere revisar cómo automatizar ${g.tema} en ${p.empresa}, solo responda "sí" y le mando opciones de horario. También me puede escribir por WhatsApp al ${TELEFONO_FIRMA}.`,
      `Le deseo mucho éxito,\n${f.nombre}`,
    ].join("\n\n"),
  };
}

/** Días después del correo 1 en que toca cada seguimiento. */
export const DIAS_PASO: Record<number, number> = { 2: 3, 3: 7, 4: 14 };
