"use client";

import { useRef, useState, type FormEvent } from "react";
import type { DemoProps } from "./index";

const GIROS = {
  musica: { label: "Academia de música", marca: "Armonía", rubro: "Academia de música y arte", persona: "Alumno", plural: "Alumnos", clases: ["Piano · inicial", "Guitarra · intermedio", "Canto · inicial"], cuotas: [950, 1100, 850], horarios: ["Lun y mié · 17:00", "Mar y jue · 18:00", "Sáb · 10:00"], icon: "♫" },
  idiomas: { label: "Escuela de idiomas", marca: "Horizonte", rubro: "Centro de idiomas", persona: "Alumno", plural: "Alumnos", clases: ["Inglés A1", "Inglés B1", "Inglés conversacional"], cuotas: [1250, 1500, 950], horarios: ["Lun y mié · 18:00", "Mar y jue · 19:00", "Sáb · 11:00"], icon: "Aa" },
  fitness: { label: "Gimnasio / Pilates", marca: "Vital Studio", rubro: "Pilates y entrenamiento", persona: "Socio", plural: "Socios", clases: ["Pilates Reformer", "Entrenamiento funcional", "Yoga y movilidad"], cuotas: [1600, 1100, 900], horarios: ["Lun y mié · 07:00", "Mar y jue · 18:00", "Sáb · 09:00"], icon: "✦" },
} as const;
type Giro = keyof typeof GIROS;
type Estado = "Activo" | "Prospecto";
type Vista = "Resumen" | "Inscripciones" | "Cobranza" | "Asistencia";
type Alumno = { id: number; nombre: string; grupo: number; estado: Estado; pagado: boolean; dias: number; asistencias: number; sesiones: number; hoy: boolean; notas: string[] };
const VISTAS: Vista[] = ["Resumen", "Inscripciones", "Cobranza", "Asistencia"];
const BASE: Alumno[] = [
  { id: 1, nombre: "Valeria Torres", grupo: 0, estado: "Activo", pagado: true, dias: -4, asistencias: 7, sesiones: 8, hoy: false, notas: ["Buen avance en el grupo."] },
  { id: 2, nombre: "Mateo Ruiz", grupo: 1, estado: "Activo", pagado: false, dias: -5, asistencias: 5, sesiones: 8, hoy: false, notas: ["Pendiente confirmar mensualidad."] },
  { id: 3, nombre: "Camila Vega", grupo: 2, estado: "Activo", pagado: true, dias: -2, asistencias: 8, sesiones: 8, hoy: true, notas: ["Asistencia regular."] },
  { id: 4, nombre: "Santiago León", grupo: 0, estado: "Activo", pagado: false, dias: 3, asistencias: 3, sesiones: 8, hoy: false, notas: ["Dar seguimiento a sus ausencias."] },
  { id: 5, nombre: "Lucía Méndez", grupo: 1, estado: "Activo", pagado: false, dias: -2, asistencias: 6, sesiones: 8, hoy: false, notas: [] },
  { id: 6, nombre: "Alex Rivera", grupo: 2, estado: "Prospecto", pagado: false, dias: 7, asistencias: 0, sesiones: 0, hoy: false, notas: ["Preguntó por horarios y precios."] },
];
const semilla = () => BASE.map(a => ({ ...a, notas: [...a.notas] }));
const money = (n: number) => new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 }).format(n);
const pago = (a: Alumno) => a.estado === "Prospecto" ? "Por inscribir" : a.pagado ? "Al corriente" : a.dias < 0 ? "Vencido" : "Pendiente";
const color = (status: string) => status === "Al corriente" || status === "Activo" || status === "Presente" ? "bg-emerald-50 text-emerald-800" : status === "Vencido" ? "bg-red-50 text-red-700" : status === "Prospecto" || status === "Por inscribir" ? "bg-indigo-50 text-indigo-700" : "bg-amber-50 text-amber-800";
const PANEL = "rounded-2xl border border-[#e8e8e5] bg-white";
const SMALL = "rounded-full px-3 py-1.5 text-xs font-bold";
const INPUT = "min-h-11 w-full rounded-xl border border-line2 bg-white px-3 py-2 text-sm text-ink";
const PRIMARY = "min-h-11 rounded-xl bg-[#bc4300] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#9e3900] disabled:opacity-50";
const SECONDARY = "min-h-11 rounded-xl border border-line2 bg-white px-3 py-2 text-sm font-bold text-ink hover:border-solar";

function Badge({ value }: { value: string }) {
  return <span className={SMALL + " " + color(value)}>{value}</span>;
}

export default function Academia({ narrar }: DemoProps) {
  const ficha = useRef<HTMLElement>(null);
  const [giro, setGiro] = useState<Giro>("musica");
  const [alumnos, setAlumnos] = useState<Alumno[]>(semilla);
  const [vista, setVista] = useState<Vista>("Resumen");
  const [filtro, setFiltro] = useState("Todos");
  const [buscar, setBuscar] = useState("");
  const [seleccion, setSeleccion] = useState<number | null>(2);
  const [nota, setNota] = useState("");
  const [aviso, setAviso] = useState("");
  const [alta, setAlta] = useState(false);
  const [nombre, setNombre] = useState("");
  const [grupoNuevo, setGrupoNuevo] = useState(0);
  const [estadoNuevo, setEstadoNuevo] = useState<Estado>("Prospecto");
  const cfg = GIROS[giro];
  const activo = alumnos.filter(a => a.estado === "Activo");
  const prospectos = alumnos.filter(a => a.estado === "Prospecto");
  const cobrados = activo.filter(a => a.pagado).reduce((s, a) => s + cfg.cuotas[a.grupo], 0);
  const pendiente = activo.filter(a => !a.pagado).reduce((s, a) => s + cfg.cuotas[a.grupo], 0);
  const vencido = activo.filter(a => !a.pagado && a.dias < 0);
  const vencidoTotal = vencido.reduce((s, a) => s + cfg.cuotas[a.grupo], 0);
  const totalSesiones = activo.reduce((s, a) => s + a.sesiones, 0);
  const porcentaje = totalSesiones ? Math.round(activo.reduce((s, a) => s + a.asistencias, 0) / totalSesiones * 100) : 0;
  const tasaCobro = cobrados + pendiente ? Math.round(cobrados / (cobrados + pendiente) * 100) : 0;
  const actual = alumnos.find(a => a.id === seleccion);
  const lista = alumnos.filter(a => {
    const texto = (a.nombre + " " + cfg.clases[a.grupo]).toLocaleLowerCase("es-MX");
    if (buscar.trim() && !texto.includes(buscar.trim().toLocaleLowerCase("es-MX"))) return false;
    if ((vista === "Cobranza" || vista === "Asistencia") && a.estado !== "Activo") return false;
    return filtro === "Todos" || a.estado === filtro || pago(a) === filtro;
  });
  const actualizar = (id: number, fn: (a: Alumno) => Alumno) => setAlumnos(prev => prev.map(a => a.id === id ? fn(a) : a));
  function cambiarGiro(g: Giro) {
    setGiro(g); resetear();
    narrar("Mismo sistema adaptado a " + GIROS[g].label.toLowerCase() + ": grupos, cuotas y horarios de ejemplo diferentes.");
  }
  function resetear() {
    setAlumnos(semilla()); setVista("Resumen"); setFiltro("Todos"); setBuscar(""); setSeleccion(2); setNota(""); setAviso(""); setAlta(false); setNombre(""); setGrupoNuevo(0); setEstadoNuevo("Prospecto");
  }
  function navegar(v: Vista, f = "Todos") {
    setVista(v); setFiltro(f); setBuscar(""); setAviso(""); setAlta(false);
    narrar(v === "Cobranza" ? "Cobranza reúne los saldos del mes. Puedes registrar un pago simulado o preparar un recordatorio." : v === "Inscripciones" ? "Cada interesado tiene un expediente. Registra un prospecto y conviértelo en alumno activo." : v === "Asistencia" ? "Consulta asistencia por alumno y registra la clase de hoy sin duplicados." : "Dirección ve alumnos activos, prospectos, ingresos, saldo y seguimiento en un solo lugar.");
  }
  function abrir(a: Alumno) {
    setSeleccion(a.id); setNota(""); setAviso("");
    narrar("Expediente de " + a.nombre + ": " + cfg.clases[a.grupo] + ", " + pago(a).toLowerCase() + " y seguimiento individual.");
    requestAnimationFrame(() => ficha.current?.scrollIntoView({ block: "nearest", behavior: "instant" }));
  }
  function inscribir(a: Alumno) {
    actualizar(a.id, p => ({ ...p, estado: "Activo", dias: 5, notas: [...p.notas, "Inscripción confirmada en demo."] }));
    setFiltro("Todos"); setAviso(""); narrar(a.nombre + " ya está inscrito. Su mensualidad de " + money(cfg.cuotas[a.grupo]) + " aparece en cobranza.");
  }
  function registrarPago(a: Alumno) {
    actualizar(a.id, p => ({ ...p, pagado: true, notas: [...p.notas, "Pago simulado registrado: " + money(cfg.cuotas[p.grupo]) + "."] }));
    setAviso(""); narrar("Pago simulado de " + money(cfg.cuotas[a.grupo]) + " registrado. El saldo disminuye y los ingresos se actualizan; no se cobra dinero real.");
  }
  function recordar(a: Alumno) {
    setAviso("Hola, " + a.nombre.split(" ")[0] + ". Te recordamos tu mensualidad de " + money(cfg.cuotas[a.grupo]) + " en " + cfg.marca + ". Si ya realizaste el pago, muchas gracias.");
    narrar("Se preparó un recordatorio de ejemplo. En esta demo no se envían mensajes ni se contacta a nadie.");
  }
  function guardarNota(e: FormEvent) {
    e.preventDefault(); if (!actual || !nota.trim()) return;
    const contenido = nota.trim();
    actualizar(actual.id, a => ({ ...a, notas: [...a.notas, contenido] }));
    setNota(""); narrar("Seguimiento agregado al expediente de " + actual.nombre + ". Todo queda en la sesión de esta demostración.");
  }
  function registrarAsistencia(a: Alumno) {
    if (a.hoy) return;
    actualizar(a.id, p => ({ ...p, asistencias: p.asistencias + 1, sesiones: p.sesiones + 1, hoy: true, notas: [...p.notas, "Asistencia de hoy registrada en demo."] }));
    narrar("Asistencia de " + a.nombre + " registrada. Se actualiza el porcentaje sin registrar dos veces la clase de hoy.");
  }
  function guardarAlta(e: FormEvent) {
    e.preventDefault(); const n = nombre.trim(); if (!n) return;
    const id = Math.max(0, ...alumnos.map(a => a.id)) + 1;
    setAlumnos(prev => [...prev, { id, nombre: n, grupo: grupoNuevo, estado: estadoNuevo, pagado: false, dias: 5, asistencias: 0, sesiones: 0, hoy: false, notas: ["Alta de ejemplo en el demo."] }]);
    setNombre(""); setAlta(false); setSeleccion(id); setVista("Inscripciones"); setFiltro("Todos"); setBuscar(""); setNota(""); setAviso("");
    narrar(n + " fue agregado como " + estadoNuevo.toLowerCase() + ". Puedes consultar su ficha y darle seguimiento.");
  }
  return (
    <div className="grid gap-4 text-[#242424]">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Elige el tipo de negocio">
        {(Object.keys(GIROS) as Giro[]).map(g => <button key={g} type="button" aria-pressed={giro === g} onClick={() => cambiarGiro(g)} className={"min-h-11 rounded-full border px-3 py-2 text-xs font-bold " + (giro === g ? "border-[#bc4300] bg-[#fff2e7] text-[#923500]" : "border-line2 bg-white text-muted")}>{GIROS[g].label}</button>)}
      </div>
      <div className="overflow-hidden rounded-2xl border border-[#e8e8e5] bg-[#f8f8f5]">
        <header className="flex flex-wrap items-center justify-between gap-3 bg-[#202321] px-4 py-5 text-white">
          <div className="flex min-w-0 items-center gap-3"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#ff7941] text-xl font-black text-[#202321]">{cfg.icon}</span><div><p className="text-[10px] font-bold uppercase tracking-widest text-[#f9bb9a]">Centro de operaciones</p><h2 className="text-xl font-extrabold leading-tight">{cfg.marca}</h2><p className="text-xs text-[#d2d6d2]">{cfg.rubro}</p></div></div>
          <span className="rounded-full border border-[#59615b] px-3 py-1 text-[10px] font-bold tracking-wide text-[#dfecd9]">DEMO · DATOS FICTICIOS</span>
        </header>
        <div className="grid gap-4 p-3 sm:p-4">
          <nav aria-label="Módulos del demo" className="grid grid-cols-2 gap-1 rounded-2xl border border-[#e8e8e5] bg-white p-1 sm:grid-cols-4">
            {VISTAS.map(v => <button type="button" key={v} data-solverin={v === "Inscripciones" ? "academia-inscripciones" : v === "Cobranza" ? "academia-cobranza" : undefined} aria-pressed={vista === v} onClick={() => navegar(v)} className={"min-h-11 rounded-xl px-2 py-2 text-xs font-bold " + (vista === v ? "bg-[#202321] text-white" : "text-[#60635f] hover:bg-[#f4f4f1]")}>{v}</button>)}
          </nav>
          <div className="grid grid-cols-2 gap-2">
            {[
              { titulo: cfg.plural + " activos", valor: activo.length, detalle: prospectos.length + " prospectos", to: "Inscripciones" as Vista, f: "Activo" },
              { titulo: "Cobrado este mes", valor: money(cobrados), detalle: tasaCobro + "% de mensualidades", to: "Cobranza" as Vista, f: "Al corriente" },
              { titulo: "Saldo por cobrar", valor: money(pendiente), detalle: vencido.length + " vencidos · " + money(vencidoTotal), to: "Cobranza" as Vista, f: "Todos" },
              { titulo: "Asistencia", valor: porcentaje + "%", detalle: "Clases registradas", to: "Asistencia" as Vista, f: "Todos" },
            ].map(k => <button type="button" key={k.titulo} onClick={() => navegar(k.to, k.f)} className={PANEL + " min-w-0 p-3 text-left transition hover:border-solar"}><p className="text-[11px] font-bold uppercase tracking-wide text-[#686c65]">{k.titulo}</p><p className="my-1 break-words text-[clamp(1.25rem,4vw,1.9rem)] font-black leading-tight tracking-tight">{k.valor}</p><p className="text-[11px] text-[#656b62]">{k.detalle}</p></button>)}
          </div>
          {vista === "Resumen" && <div className={PANEL + " grid gap-3 p-4"}>
            <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-extrabold">Pulso del mes</h3><span className="text-xs font-bold text-[#477347]">{tasaCobro}% cobrado</span></div>
            <div className="h-2.5 overflow-hidden rounded-full bg-[#f4d5c4]" aria-label={tasaCobro + "% de cobro"}><div className="h-full rounded-full bg-[#44855b] transition-all duration-300" style={{ width: tasaCobro + "%" }} /></div>
            <div className="grid gap-2 sm:grid-cols-2"><button className="rounded-xl border border-red-100 bg-red-50 p-3 text-left text-xs font-bold text-red-800 hover:border-red-300" onClick={() => navegar("Cobranza", "Vencido")}>{vencido.length} mensualidades vencidas →</button><button className="rounded-xl border border-indigo-100 bg-indigo-50 p-3 text-left text-xs font-bold text-indigo-800 hover:border-indigo-300" onClick={() => navegar("Inscripciones", "Prospecto")}>{prospectos.length} prospectos por inscribir →</button></div>
          </div>}
          <section className={PANEL + " grid gap-3 p-3 sm:p-4"}>
            <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="text-base font-extrabold">{vista === "Cobranza" ? "Mensualidades" : vista === "Asistencia" ? "Control de asistencia" : cfg.plural + " e interesados"}</h3><p className="text-xs text-muted">Selecciona una ficha para probar el seguimiento.</p></div><button onClick={() => { setAlta(!alta); setVista("Inscripciones"); setFiltro("Todos"); setBuscar(""); }} className={PRIMARY} aria-expanded={alta}>+ Nueva inscripción</button></div>
            {alta && <form onSubmit={guardarAlta} className="grid gap-3 rounded-xl border border-[#f3cfb9] bg-peach p-3"><p className="text-xs font-bold">Usa datos ficticios. No se guardan ni se envían.</p><label className="grid gap-1 text-xs font-bold">Nombre de ejemplo<input className={INPUT} value={nombre} maxLength={55} onChange={e => setNombre(e.target.value)} required placeholder="Ej. Persona Demo" /></label><label className="grid gap-1 text-xs font-bold">Grupo<select className={INPUT} value={grupoNuevo} onChange={e => setGrupoNuevo(Number(e.target.value))}>{cfg.clases.map((c, i) => <option key={c} value={i}>{c} · {money(cfg.cuotas[i])}</option>)}</select></label><label className="grid gap-1 text-xs font-bold">Estatus<select className={INPUT} value={estadoNuevo} onChange={e => setEstadoNuevo(e.target.value as Estado)}><option>Prospecto</option><option>Activo</option></select></label><div className="flex flex-wrap gap-2"><button className={PRIMARY} type="submit" disabled={!nombre.trim()}>Agregar registro</button><button className={SECONDARY} type="button" onClick={() => setAlta(false)}>Cancelar</button></div></form>}
            <div className="grid grid-cols-[minmax(0,1fr)_minmax(95px,0.7fr)] gap-2"><input aria-label="Buscar alumno o grupo" className={INPUT} value={buscar} onChange={e => setBuscar(e.target.value)} placeholder="Buscar nombre o grupo" /><select aria-label="Filtrar registros" className={INPUT} value={filtro} onChange={e => setFiltro(e.target.value)}>{(vista === "Cobranza" ? ["Todos", "Vencido", "Pendiente", "Al corriente"] : vista === "Asistencia" ? ["Todos"] : ["Todos", "Activo", "Prospecto", "Vencido", "Pendiente", "Al corriente"]).map(f => <option key={f}>{f}</option>)}</select></div>
            <p className="text-xs text-muted">{lista.length} registros</p>
            <div className="grid gap-2">{lista.map(a => <button type="button" key={a.id} onClick={() => abrir(a)} aria-pressed={seleccion === a.id} className={"min-w-0 rounded-xl border p-3 text-left " + (seleccion === a.id ? "border-[#bc4300] bg-[#fff8f2]" : "border-line bg-white hover:border-solar")}><div className="flex flex-wrap items-start justify-between gap-2"><div className="flex min-w-0 items-center gap-2"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#eaf0e6] text-xs font-extrabold text-[#416245]">{a.nombre.split(" ").slice(0, 2).map(s => s[0]).join("")}</span><div className="min-w-0"><p className="break-words text-sm font-extrabold">{a.nombre}</p><p className="text-[11px] text-muted">{cfg.clases[a.grupo]}</p></div></div><Badge value={vista === "Inscripciones" ? a.estado : vista === "Asistencia" ? (a.hoy ? "Presente" : "Sin registrar") : pago(a)} /></div><div className="mt-2 flex flex-wrap justify-between gap-2 text-xs text-muted"><span>{vista === "Asistencia" ? (a.hoy ? "Clase de hoy registrada" : "Falta registrar hoy") : cfg.horarios[a.grupo]}</span><b className="text-ink">{vista === "Asistencia" ? a.asistencias + "/" + a.sesiones + " clases" : a.estado === "Prospecto" ? "Por inscribir" : money(cfg.cuotas[a.grupo]) + "/mes"}</b></div></button>)}</div>
            {lista.length === 0 && <p className="rounded-xl bg-[#f5f5f3] p-4 text-center text-sm text-muted">No hay coincidencias con esos filtros.</p>}
          </section>
          {actual && <section ref={ficha} className={PANEL + " grid gap-3 p-4"} aria-label={"Expediente de " + actual.nombre}>
            <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-[10px] font-bold uppercase tracking-widest text-muted">Expediente individual</p><h3 className="text-lg font-black">{actual.nombre}</h3><p className="text-xs text-muted">{cfg.clases[actual.grupo]} · {cfg.horarios[actual.grupo]}</p></div><Badge value={pago(actual)} /></div>
            <div className="grid grid-cols-2 gap-2"><div className="rounded-xl bg-[#f5f5f3] p-3"><p className="text-xs text-muted">Mensualidad</p><b className="text-base">{money(cfg.cuotas[actual.grupo])}</b><p className="text-xs">{actual.estado === "Prospecto" ? "Sin cargo hasta inscripción" : actual.pagado ? "Pagada" : actual.dias < 0 ? Math.abs(actual.dias) + " días de atraso" : "Vence en " + actual.dias + " días"}</p></div><div className="rounded-xl bg-[#f5f5f3] p-3"><p className="text-xs text-muted">Asistencia</p><b className="text-base">{actual.sesiones ? Math.round(actual.asistencias / actual.sesiones * 100) + "%" : "Sin clases"}</b><p className="text-xs">{actual.asistencias} de {actual.sesiones} sesiones</p></div></div>
            <div className="flex flex-wrap gap-2">{actual.estado === "Prospecto" ? <button className={PRIMARY} onClick={() => inscribir(actual)}>Confirmar inscripción</button> : <>{!actual.pagado && <><button className={PRIMARY} onClick={() => registrarPago(actual)}>Registrar pago simulado</button><button className={SECONDARY} onClick={() => recordar(actual)}>Ver recordatorio</button></>}<button className={SECONDARY + " disabled:opacity-50"} disabled={actual.hoy} onClick={() => registrarAsistencia(actual)}>{actual.hoy ? "Asistencia de hoy registrada ✓" : "Registrar asistencia de hoy"}</button></>}</div>
            {aviso && <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm"><b className="text-xs text-emerald-800">VISTA PREVIA · NO ENVIADO</b><p>{aviso}</p></div>}
            <div><h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-muted">Historial de seguimiento</h4>{actual.notas.length ? <ul className="grid gap-2">{actual.notas.map((n, i) => <li key={i} className="rounded-xl border border-line bg-white p-3 break-words text-xs"><span className="mr-1 font-bold text-[#bc4300]">•</span>{n}</li>)}</ul> : <p className="text-xs text-muted">Sin notas todavía.</p>}</div>
            <form className="grid gap-2" onSubmit={guardarNota}><label className="grid gap-1 text-xs font-bold">Agregar nota ficticia<textarea className={INPUT} value={nota} onChange={e => setNota(e.target.value)} maxLength={220} rows={2} placeholder="Ej. Confirmar horario de la próxima clase" /></label><button className={SECONDARY} type="submit" disabled={!nota.trim()}>Guardar seguimiento</button></form>
          </section>}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white p-3 text-[11px] text-muted"><span>Simulación local. No realiza cobros, envíos ni guarda datos reales.</span><button className="min-h-11 font-bold text-[#923500] underline" onClick={() => { resetear(); narrar("Demo reiniciado con sus datos ficticios originales."); }}>Reiniciar demo</button></div>
        </div>
      </div>
    </div>
  );
}
