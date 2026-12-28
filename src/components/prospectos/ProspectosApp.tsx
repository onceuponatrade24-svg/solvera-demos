"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ESCRITOS,
  ESTATUS,
  INTERESADOS,
  LLAMADAS,
  META_PROSPECTOS,
  RESPONDIERON,
  VARIANTES,
  type Estatus,
  type Prospecto,
} from "@/lib/prospectos/tipos";

const RECUERDA = "prospectos-codigo";
const sinAcentos = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const ciudadBase = (s: string) => (s.split("(")[0].trim() || "Sin ciudad");
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 1000) / 10}%` : "—");
const num = (n: number) => n.toLocaleString("es-MX");

async function api(ruta: string, codigo: string, metodo: "GET" | "POST", cuerpo?: unknown) {
  const r = await fetch(ruta, {
    method: metodo,
    headers: { "x-codigo": codigo, ...(cuerpo ? { "Content-Type": "application/json" } : {}) },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
    cache: "no-store",
  });
  const d = await r.json().catch(() => null);
  return { ok: r.ok && !!d?.ok, status: r.status, d };
}

export function ProspectosApp() {
  const [codigo, setCodigo] = useState("");
  const [lista, setLista] = useState<Record<string, Prospecto> | null>(null);
  const [estado, setEstado] = useState<"inicio" | "pide" | "abriendo">("inicio");
  const [error, setError] = useState("");

  const entrar = useCallback(async (c: string) => {
    setEstado("abriendo");
    setError("");
    const r = await api("/api/prospectos", c, "GET").catch(() => null);
    if (r?.ok) {
      setCodigo(c);
      setLista(r.d.prospectos ?? {});
      try {
        localStorage.setItem(RECUERDA, c);
      } catch {}
      return;
    }
    try {
      localStorage.removeItem(RECUERDA);
    } catch {}
    setError(r?.d?.error || "No pude abrir la lista. Revisa tu internet.");
    setEstado("pide");
  }, []);

  useEffect(() => {
    let g: string | null = null;
    try {
      g = localStorage.getItem(RECUERDA);
    } catch {}
    if (g) entrar(g);
    else setEstado("pide");
  }, [entrar]);

  const salir = () => {
    try {
      localStorage.removeItem(RECUERDA);
    } catch {}
    setLista(null);
    setEstado("pide");
  };

  if (lista) return <Tablero inicial={lista} codigo={codigo} salir={salir} />;
  if (estado === "inicio") return null;
  return <Entrar error={error} abriendo={estado === "abriendo"} entrar={entrar} />;
}

function Entrar({ error, abriendo, entrar }: { error: string; abriendo: boolean; entrar: (c: string) => void }) {
  const [c, setC] = useState("");
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-5">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (c.trim()) entrar(c.trim());
        }}
        className="rounded-3xl border border-line bg-white p-7 shadow-[0_30px_60px_-40px_rgba(26,26,26,.35)]"
      >
        <p className="label text-solar">Privado</p>
        <h1 className="mt-1 text-2xl font-extrabold">Prospectos Solvera</h1>
        <p className="mt-1 text-[14.5px] text-muted">Escribe tu código para entrar.</p>
        <label className="mt-5 block text-sm font-semibold" htmlFor="codigo">
          Código
        </label>
        <input
          id="codigo"
          type="password"
          inputMode="numeric"
          autoComplete="current-password"
          value={c}
          onChange={(e) => setC(e.target.value)}
          className="mt-1.5 w-full rounded-2xl border border-line2 px-4 py-3 text-center text-xl tracking-[0.4em] outline-none focus:border-solar"
        />
        {error && <p className="mt-2 text-sm font-semibold text-bad">{error}</p>}
        <button className="btn btn-pri mt-5 w-full" disabled={abriendo}>
          {abriendo ? "Abriendo…" : "Entrar"}
        </button>
      </form>
    </main>
  );
}

type Resumen = { escritos: number; respondieron: number; interesados: number; llamadas: number };
function resumir(ps: Prospecto[]): Resumen {
  return {
    escritos: ps.filter((p) => ESCRITOS.includes(p.estatus)).length,
    respondieron: ps.filter((p) => RESPONDIERON.includes(p.estatus)).length,
    interesados: ps.filter((p) => INTERESADOS.includes(p.estatus)).length,
    llamadas: ps.filter((p) => LLAMADAS.includes(p.estatus)).length,
  };
}

function Tablero({ inicial, codigo, salir }: { inicial: Record<string, Prospecto>; codigo: string; salir: () => void }) {
  const [lista, setLista] = useState(inicial);
  const [busca, setBusca] = useState("");
  const [fCiudad, setFCiudad] = useState("");
  const [fGiro, setFGiro] = useState("");
  const [fEstatus, setFEstatus] = useState<Estatus | "">("");
  const [mostrar, setMostrar] = useState(150);
  const [aviso, setAviso] = useState("");
  const pendientes = useRef(new Set<string>());

  const todos = useMemo(() => Object.values(lista).sort((a, b) => b.fecha.localeCompare(a.fecha) || a.empresa.localeCompare(b.empresa, "es")), [lista]);

  const recargar = useCallback(async () => {
    const r = await api("/api/prospectos", codigo, "GET").catch(() => null);
    if (!r?.ok) return;
    setLista((prev) => {
      const n = { ...(r.d.prospectos as Record<string, Prospecto>) };
      for (const id of pendientes.current) if (prev[id]) n[id] = prev[id];
      return n;
    });
  }, [codigo]);

  useEffect(() => {
    const t = setInterval(() => document.visibilityState === "visible" && recargar(), 45_000);
    return () => clearInterval(t);
  }, [recargar]);

  const cambiar = (id: string, c: Partial<Prospecto>) => {
    setLista((prev) => ({ ...prev, [id]: { ...prev[id], ...c } }));
    pendientes.current.add(id);
    api("/api/prospectos", codigo, "POST", { cambios: { [id]: c } })
      .then((r) => setAviso(r.ok ? "" : "No se guardó. Revisa tu internet."))
      .catch(() => setAviso("Sin conexión: el cambio no se guardó."))
      .finally(() => pendientes.current.delete(id));
  };

  const ciudades = useMemo(() => contarPor(todos, (p) => ciudadBase(p.ciudad)), [todos]);
  const giros = useMemo(() => contarPor(todos, (p) => p.giro.split("(")[0].trim() || "Sin giro"), [todos]);

  const filas = useMemo(() => {
    const q = sinAcentos(busca.trim());
    return todos.filter(
      (p) =>
        (!fCiudad || ciudadBase(p.ciudad) === fCiudad) &&
        (!fGiro || (p.giro.split("(")[0].trim() || "Sin giro") === fGiro) &&
        (!fEstatus || p.estatus === fEstatus) &&
        (!q || sinAcentos(`${p.empresa} ${p.giro} ${p.ciudad} ${p.correo} ${p.telefono} ${p.notas}`).includes(q)),
    );
  }, [todos, busca, fCiudad, fGiro, fEstatus]);

  const total = todos.length;
  const conCorreo = todos.filter((p) => p.correo).length;
  const r = resumir(todos);
  const clientes = todos.filter((p) => p.estatus === "cliente").length;

  return (
    <main className="mx-auto w-full max-w-7xl px-4 pb-20 pt-5">
      <header className="flex items-start justify-between gap-3">
        <div>
          <p className="label text-solar">Privado</p>
          <h1 className="text-[26px] font-extrabold leading-tight">Prospectos Solvera</h1>
          <p className="text-[13px] text-muted">Empresas que encuentra la búsqueda diaria, los correos que les mandamos y qué está funcionando.</p>
        </div>
        <button className="btn !min-h-[38px] flex-none !px-3.5 !py-2 text-[13px]" onClick={salir}>
          Salir
        </button>
      </header>

      <section className="mt-5 rounded-2xl border border-line bg-white p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-[15px] font-bold">
            Meta: {num(total)} de {num(META_PROSPECTOS)} posibles clientes
          </p>
          <p className="text-[13px] text-muted">{pct(total, META_PROSPECTOS)} de la meta</p>
        </div>
        <div className="mt-2 h-3 overflow-hidden rounded-full bg-line">
          <div className="h-full rounded-full bg-solar" style={{ width: `${Math.min(100, (total / META_PROSPECTOS) * 100)}%` }} />
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          <Dato titulo="Con correo" valor={num(conCorreo)} nota={`${num(total - conCorreo)} solo teléfono`} />
          <Dato titulo="Les escribimos" valor={num(r.escritos)} />
          <Dato titulo="Respondieron" valor={num(r.respondieron)} nota={pct(r.respondieron, r.escritos)} />
          <Dato titulo="Interesados" valor={num(r.interesados)} nota={pct(r.interesados, r.escritos)} />
          <Dato titulo="Videollamadas" valor={num(r.llamadas)} nota={`${pct(r.llamadas, r.escritos)} de los correos`} />
          <Dato titulo="Clientes" valor={num(clientes)} />
        </div>
      </section>

      <Funciona todos={todos} />
      <Envios codigo={codigo} todos={todos} alCambiar={recargar} />

      <section className="mt-6">
        <h2 className="text-lg font-extrabold">Lista de prospectos</h2>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar empresa, correo, teléfono…"
            aria-label="Buscar"
            className="w-full rounded-2xl border border-line2 bg-white px-4 py-2.5 text-base outline-none focus:border-solar sm:max-w-xs"
          />
          <Filtro etiqueta="Ciudad" valor={fCiudad} poner={setFCiudad} opciones={ciudades} todas="Todas las ciudades" />
          <Filtro etiqueta="Giro" valor={fGiro} poner={setFGiro} opciones={giros} todas="Todos los giros" />
          <select
            aria-label="Estatus"
            value={fEstatus}
            onChange={(e) => setFEstatus(e.target.value as Estatus | "")}
            className="rounded-full border border-line2 bg-white px-3 py-2 text-[13px] font-bold outline-none focus:border-solar"
          >
            <option value="">Todos los estatus</option>
            {ESTATUS.map((e) => (
              <option key={e.id} value={e.id}>
                {e.nombre} ({todos.filter((p) => p.estatus === e.id).length})
              </option>
            ))}
          </select>
          <span className="text-[13px] text-muted">{num(filas.length)} empresas</span>
        </div>
        {aviso && <p className="mt-2 text-sm font-semibold text-bad">{aviso}</p>}

        <div className="mt-3 overflow-x-auto rounded-2xl border border-line bg-white">
          <table className="w-full min-w-[1500px] border-collapse text-left text-[13.5px]">
            <thead>
              <tr className="border-b border-line bg-[#faf8f5] text-[11.5px] uppercase tracking-[0.08em] text-muted">
                {["Encontrada", "Empresa", "Giro", "Ciudad", "Correo", "Teléfono", "Por qué encaja", "Solución", "Versión", "Correo #", "Estatus", "Notas"].map((t) => (
                  <th key={t} className="px-3 py-3 font-bold">
                    {t}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filas.slice(0, mostrar).map((p) => (
                <Fila key={p.id} p={p} cambiar={cambiar} />
              ))}
              {!filas.length && (
                <tr>
                  <td colSpan={12} className="px-3 py-8 text-center text-muted">
                    No hay prospectos con esos filtros.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {filas.length > mostrar && (
          <button className="btn mt-3" onClick={() => setMostrar((m) => m + 300)}>
            Ver más ({num(filas.length - mostrar)} restantes)
          </button>
        )}
      </section>
    </main>
  );
}

function contarPor(ps: Prospecto[], f: (p: Prospecto) => string) {
  const m = new Map<string, number>();
  for (const p of ps) m.set(f(p), (m.get(f(p)) ?? 0) + 1);
  return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "es"));
}

function Dato({ titulo, valor, nota }: { titulo: string; valor: string; nota?: string }) {
  return (
    <div className="rounded-xl border border-line px-3 py-2.5">
      <p className="text-[11.5px] font-bold uppercase tracking-[0.08em] text-muted">{titulo}</p>
      <p className="text-[22px] font-extrabold leading-tight">{valor}</p>
      {nota && <p className="text-[12px] text-muted">{nota}</p>}
    </div>
  );
}

function Filtro({ etiqueta, valor, poner, opciones, todas }: { etiqueta: string; valor: string; poner: (v: string) => void; opciones: [string, number][]; todas: string }) {
  return (
    <select
      aria-label={etiqueta}
      value={valor}
      onChange={(e) => poner(e.target.value)}
      className={`rounded-full border px-3 py-2 text-[13px] font-bold outline-none focus:border-solar ${valor ? "border-ink bg-ink text-white" : "border-line2 bg-white"}`}
    >
      <option value="">{todas}</option>
      {opciones.map(([c, n]) => (
        <option key={c} value={c}>
          {c} ({n})
        </option>
      ))}
    </select>
  );
}

function Funciona({ todos }: { todos: Prospecto[] }) {
  const porVersion = VARIANTES.map((v) => ({ nombre: `${v.nombre}`, asunto: v.asunto, ...resumir(todos.filter((p) => p.variante === v.id)) }));
  const grupos = (f: (p: Prospecto) => string) =>
    contarPor(todos.filter((p) => ESCRITOS.includes(p.estatus)), f)
      .slice(0, 8)
      .map(([k]) => ({ nombre: k, ...resumir(todos.filter((p) => f(p) === k)) }));
  const tablas: { titulo: string; filas: ({ nombre: string; asunto?: string } & Resumen)[] }[] = [
    { titulo: "Por versión del correo", filas: porVersion },
    { titulo: "Por giro", filas: grupos((p) => p.giro.split("(")[0].trim() || "Sin giro") },
    { titulo: "Por ciudad", filas: grupos((p) => ciudadBase(p.ciudad)) },
  ];
  const mejor = [...porVersion].filter((v) => v.escritos >= 20).sort((a, b) => b.llamadas / b.escritos - a.llamadas / a.escritos || b.respondieron / b.escritos - a.respondieron / a.escritos)[0];
  return (
    <section className="mt-6">
      <h2 className="text-lg font-extrabold">¿Qué correo está funcionando?</h2>
      <p className="text-[13px] text-muted">
        {mejor
          ? `Va ganando: ${mejor.nombre} (${pct(mejor.llamadas, mejor.escritos)} videollamadas, ${pct(mejor.respondieron, mejor.escritos)} respuestas).`
          : "Cada correo nuevo sale con la versión A, B o C, parejo. Con 20 o más correos por versión se ve cuál consigue más respuestas y videollamadas."}
      </p>
      <div className="mt-3 grid gap-3 lg:grid-cols-3">
        {tablas.map((t) => (
          <div key={t.titulo} className="overflow-x-auto rounded-2xl border border-line bg-white">
            <p className="border-b border-line px-3 py-2 text-[13px] font-bold">{t.titulo}</p>
            <table className="w-full border-collapse text-[12.5px]">
              <thead>
                <tr className="text-[11px] uppercase tracking-[0.06em] text-muted">
                  <th className="px-3 py-2 text-left font-bold"></th>
                  <th className="px-2 py-2 text-right font-bold">Correos</th>
                  <th className="px-2 py-2 text-right font-bold">Respuestas</th>
                  <th className="px-2 py-2 text-right font-bold">Interés</th>
                  <th className="px-2 py-2 text-right font-bold">Llamadas</th>
                </tr>
              </thead>
              <tbody>
                {t.filas.map((f) => (
                  <tr key={f.nombre} className="border-t border-line">
                    <td className="px-3 py-2">
                      <span className="font-semibold">{f.nombre}</span>
                      {f.asunto && <span className="block text-[11.5px] text-muted">Asunto: {f.asunto}</span>}
                    </td>
                    <td className="px-2 py-2 text-right">{f.escritos}</td>
                    <td className="px-2 py-2 text-right">
                      {f.respondieron} <span className="text-muted">{pct(f.respondieron, f.escritos)}</span>
                    </td>
                    <td className="px-2 py-2 text-right">{f.interesados}</td>
                    <td className="px-2 py-2 text-right font-bold text-ok">{f.llamadas}</td>
                  </tr>
                ))}
                {!t.filas.length && (
                  <tr>
                    <td colSpan={5} className="px-3 py-4 text-center text-muted">
                      Aún no salen correos.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        ))}
      </div>
    </section>
  );
}

type EstadoEnvio = {
  config: { activo: boolean; firmaNombre: string; firmaPuesto: string; limiteNuevos: number };
  gmail: { ok: boolean; error?: string };
  hoy: { total: number; nuevos: number };
  tope: number;
  respaldo: { liga: string; ultimo: string; error: string };
};

function Envios({ codigo, todos, alCambiar }: { codigo: string; todos: Prospecto[]; alCambiar: () => void }) {
  const [est, setEst] = useState<EstadoEnvio | null>(null);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const [ejemplo, setEjemplo] = useState("");
  const [version, setVersion] = useState("A");
  const [textos, setTextos] = useState<{ asunto: string; cuerpo: string }[] | null>(null);
  const [leido, setLeido] = useState(false);
  const conCorreo = todos.filter((p) => p.correo);
  const muestra = ejemplo || conCorreo[0]?.id || todos[0]?.id || "";

  const cargar = useCallback(async () => {
    const r = await api("/api/prospectos/envio", codigo, "POST", { accion: "estado" }).catch(() => null);
    if (r?.ok) setEst(r.d);
    else setErr(r?.d?.error || "No pude leer el estado de los envíos.");
  }, [codigo]);
  useEffect(() => {
    cargar();
  }, [cargar]);

  const accion = async (cuerpo: Record<string, unknown>, listo: string) => {
    setMsg("Un momento…");
    const r = await api("/api/prospectos/envio", codigo, "POST", cuerpo).catch(() => null);
    setMsg(r?.ok ? listo : r?.d?.error || "No se pudo.");
    if (r?.ok && cuerpo.accion === "vista") setTextos(r.d.correos);
    if (r?.ok) {
      cargar();
      alCambiar();
    }
  };

  return (
    <section className="mt-6 rounded-2xl border border-line bg-white p-4">
      <h2 className="text-lg font-extrabold">Correos desde direccion@solveralabs.com.mx</h2>
      {!est ? (
        <p className="mt-1 text-[13px] text-muted">{err || "Cargando…"}</p>
      ) : (
        <>
          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[13.5px]">
            <span className={est.gmail.ok ? "font-semibold text-ok" : "font-semibold text-warn"}>
              {est.gmail.ok ? "● Gmail conectado" : "● Falta dar permiso de Gmail a Dirección"}
            </span>
            <span className={est.config.activo ? "font-semibold text-ok" : "font-semibold text-warn"}>
              {est.config.activo ? "● Envíos activados" : "● Envíos apagados"}
            </span>
            <span>
              Hoy: <b>{est.hoy.nuevos}</b> de {est.config.limiteNuevos} nuevos · {est.hoy.total} en total (tope {est.tope})
            </span>
          </div>
          <p className="mt-2 text-[13px]">
            Respaldo en Google Sheets:{" "}
            {est.respaldo.liga ? (
              <a className="font-bold text-solar underline" href={est.respaldo.liga} target="_blank" rel="noreferrer">
                abrir la hoja
              </a>
            ) : (
              <span className="text-muted">se crea al conectar la cuenta de Dirección</span>
            )}
            {est.respaldo.ultimo && (
              <span className="text-muted">
                {" "}
                · actualizada {new Date(est.respaldo.ultimo).toLocaleString("es-MX", { timeZone: "America/Mexico_City", dateStyle: "medium", timeStyle: "short" })}
              </span>
            )}
            {est.respaldo.error && <span className="font-semibold text-bad"> · {est.respaldo.error}</span>}
          </p>
          {!est.gmail.ok && (
            <p className="mt-2 text-[13px]">
              Para conectar:{" "}
              <a className="font-bold text-solar underline" href={`/api/santiago/google/conectar?codigo=${encodeURIComponent(codigo)}`}>
                dar permiso con la cuenta de Dirección
              </a>
              .
            </p>
          )}

          <div className="mt-3 grid gap-3 md:grid-cols-3">
            <label className="text-[13px] font-semibold">
              Firma (nombre)
              <input
                defaultValue={est.config.firmaNombre}
                onBlur={(e) => e.target.value !== est.config.firmaNombre && accion({ accion: "config", firmaNombre: e.target.value }, "Firma guardada.")}
                className="mt-1 w-full rounded-xl border border-line2 px-3 py-2 font-normal outline-none focus:border-solar"
              />
            </label>
            <label className="text-[13px] font-semibold">
              Puesto
              <input
                defaultValue={est.config.firmaPuesto}
                onBlur={(e) => e.target.value !== est.config.firmaPuesto && accion({ accion: "config", firmaPuesto: e.target.value }, "Puesto guardado.")}
                className="mt-1 w-full rounded-xl border border-line2 px-3 py-2 font-normal outline-none focus:border-solar"
              />
            </label>
            <label className="text-[13px] font-semibold">
              Correos nuevos por día
              <select
                value={est.config.limiteNuevos}
                onChange={(e) => accion({ accion: "config", limiteNuevos: Number(e.target.value) }, "Límite guardado.")}
                className="mt-1 w-full rounded-xl border border-line2 px-3 py-2 font-normal outline-none focus:border-solar"
              >
                {[5, 10, 15, 20].map((n) => (
                  <option key={n} value={n}>
                    {n} al día{n === 10 ? " (primera semana)" : n === 20 ? " (meta)" : ""}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="mt-4 rounded-xl bg-[#faf8f5] p-3">
            <p className="text-[13.5px] font-bold">Revisar los textos antes de activar</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <select
                aria-label="Empresa de ejemplo"
                value={muestra}
                onChange={(e) => setEjemplo(e.target.value)}
                className="max-w-xs rounded-full border border-line2 bg-white px-3 py-2 text-[13px] outline-none"
              >
                {(conCorreo.length ? conCorreo : todos).slice(0, 300).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.empresa} · {ciudadBase(p.ciudad)}
                  </option>
                ))}
              </select>
              <select aria-label="Versión" value={version} onChange={(e) => setVersion(e.target.value)} className="rounded-full border border-line2 bg-white px-3 py-2 text-[13px] outline-none">
                {VARIANTES.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.nombre}
                  </option>
                ))}
              </select>
              <button className="btn !min-h-[36px] !py-1.5 text-[13px]" disabled={!muestra} onClick={() => accion({ accion: "vista", id: muestra, variante: version }, "")}>
                Ver los 4 correos
              </button>
              <button
                className="btn !min-h-[36px] !py-1.5 text-[13px]"
                disabled={!muestra || !est.gmail.ok}
                onClick={() => accion({ accion: "prueba", id: muestra, variante: version }, "Listo: revisa la bandeja de direccion@ (4 correos de prueba).")}
              >
                Mandarme la prueba
              </button>
            </div>
            {textos && (
              <div className="mt-3 grid gap-2 md:grid-cols-2">
                {textos.map((t, i) => (
                  <div key={i} className="rounded-xl border border-line bg-white p-3">
                    <p className="text-[12px] font-bold uppercase tracking-[0.06em] text-muted">
                      Correo {i + 1} · día {[1, 3, 7, 14][i]}
                    </p>
                    <p className="mt-1 text-[13px] font-bold">{i === 0 ? `Asunto: ${t.asunto}` : "Va como respuesta en el mismo hilo"}</p>
                    <pre className="mt-1 whitespace-pre-wrap font-sans text-[13px] leading-relaxed">{t.cuerpo}</pre>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            {est.config.activo ? (
              <button className="btn" onClick={() => accion({ accion: "config", activo: false }, "Envíos apagados. No sale nada hasta volver a activarlos.")}>
                Pausar envíos
              </button>
            ) : (
              <>
                <label className="flex items-center gap-2 text-[13.5px] font-semibold">
                  <input type="checkbox" checked={leido} onChange={(e) => setLeido(e.target.checked)} className="h-4 w-4 accent-solar" />
                  Leí los textos y apruebo que salgan desde direccion@
                </label>
                <button
                  className="btn btn-pri"
                  disabled={!leido || !est.gmail.ok}
                  onClick={() => accion({ accion: "config", activo: true }, "Envíos activados: la tarea diaria empieza a mandar desde mañana.")}
                >
                  Activar envíos
                </button>
              </>
            )}
            {msg && <span className="text-[13px] font-semibold">{msg}</span>}
          </div>
        </>
      )}
    </section>
  );
}

function Fila({ p, cambiar }: { p: Prospecto; cambiar: (id: string, c: Partial<Prospecto>) => void }) {
  const e = ESTATUS.find((x) => x.id === p.estatus);
  const tel = p.telefono.replace(/^whatsapp\s*/i, "");
  const digitos = tel.split("/")[0].replace(/\D/g, "");
  const wa = digitos.length >= 10 ? `https://wa.me/${digitos.length === 10 ? "52" + digitos : digitos}` : "";
  const sitio = /^https?:\/\//.test(p.sitio) ? p.sitio : /^[\w-]+(\.[\w-]+)+/.test(p.sitio) ? `https://${p.sitio}` : "";
  return (
    <tr className="border-b border-line align-top last:border-0">
      <td className="whitespace-nowrap px-3 py-2.5 text-muted">{p.fecha}</td>
      <td className="px-3 py-2.5">
        <span className="font-bold">{p.empresa}</span>
        {sitio ? (
          <a href={sitio} target="_blank" rel="noreferrer" className="block text-[12px] text-solar underline">
            {p.sitio.replace(/^https?:\/\//, "")}
          </a>
        ) : (
          <span className="block text-[12px] text-muted">{p.sitio || "Sin sitio"}</span>
        )}
        {p.redes && <span className="block max-w-[220px] truncate text-[11.5px] text-muted" title={p.redes}>{p.redes}</span>}
      </td>
      <td className="px-3 py-2.5">{p.giro}</td>
      <td className="px-3 py-2.5">{p.ciudad}</td>
      <td className="px-3 py-2.5">
        <input
          defaultValue={p.correo}
          placeholder="agregar correo"
          onBlur={(ev) => ev.target.value.trim().toLowerCase() !== p.correo && cambiar(p.id, { correo: ev.target.value.trim().toLowerCase(), ...(p.estatus === "sin-correo" && ev.target.value.trim() ? { estatus: "nuevo" } : {}) })}
          className="w-[210px] rounded-lg border border-line2 px-2 py-1 text-[13px] outline-none focus:border-solar"
        />
        {p.contacto && <span className="block text-[11.5px] text-muted">{p.contacto}</span>}
      </td>
      <td className="whitespace-nowrap px-3 py-2.5">
        {p.telefono}
        {wa && (
          <a href={wa} target="_blank" rel="noreferrer" className="block text-[12px] font-semibold text-ok underline">
            WhatsApp
          </a>
        )}
      </td>
      <td className="max-w-[260px] px-3 py-2.5 text-[12.5px]">{p.senal}</td>
      <td className="max-w-[180px] px-3 py-2.5 text-[12.5px]">{p.solucion}</td>
      <td className="px-3 py-2.5 text-center font-bold">{p.variante || "—"}</td>
      <td className="px-3 py-2.5 text-center">{p.paso ? `${p.paso} de 4` : "—"}</td>
      <td className="px-3 py-2.5">
        <select
          value={p.estatus}
          onChange={(ev) => cambiar(p.id, { estatus: ev.target.value as Estatus })}
          className="rounded-full border px-2.5 py-1 text-[12.5px] font-bold outline-none"
          style={{ borderColor: e?.color, color: e?.color }}
        >
          {ESTATUS.map((x) => (
            <option key={x.id} value={x.id}>
              {x.nombre}
            </option>
          ))}
        </select>
      </td>
      <td className="px-3 py-2.5">
        <textarea
          defaultValue={p.notas}
          rows={1}
          onBlur={(ev) => ev.target.value !== p.notas && cambiar(p.id, { notas: ev.target.value })}
          className="w-[200px] rounded-lg border border-line2 px-2 py-1 text-[13px] outline-none focus:border-solar"
        />
      </td>
    </tr>
  );
}
