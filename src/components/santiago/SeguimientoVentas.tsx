"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ANIOS,
  armarRegistros,
  fechaCorta,
  CALENDARIO_EQUIPO,
  NIVELES_WEB,
  precioDe,
  PRODUCTO_WEB,
  PRODUCTOS,
  guardarLlamadas,
  guardarSinSubir,
  leerLlamadas,
  leerSinSubir,
  aplicarReinicio,
  contactado,
  reinicioLocal,
  ordenOrigen,
  type Estatus,
  type Nuevo,
  type Llamada,
  type Origen,
  type Registro,
} from "@/lib/santiago/ventas";

const sinAcentos = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

function calendarioUrl(r: Registro, l: Llamada) {
  const detalles = [`Cliente: ${r.cliente}`];
  if (r.celular) detalles.push(`Celular: ${r.celular}`);
  if (r.ciudad) detalles.push(`Ciudad: ${r.ciudad}`);
  if (l.producto && PRODUCTOS.includes(l.producto)) detalles.push(`Producto ofrecido: ${l.producto}${l.nivelWeb ? ` (${l.nivelWeb})` : ""}`);
  const p = precioDe(l.producto, l.nivelWeb);
  if (p) detalles.push(`Precio: ${p.precio}${p.nota ? ` (${p.nota})` : ""}`);
  if (l.comentario) detalles.push(`Comentarios: ${l.comentario}`);
  detalles.push("", "Agendada desde Clientes Comercializadora TRD.");
  const q = new URLSearchParams({
    action: "TEMPLATE",
    text: `Videollamada · ${r.cliente}${l.producto && PRODUCTOS.includes(l.producto) ? ` · ${l.producto}` : ""}`,
    details: detalles.join("\n"),
    location: "Google Meet",
  });
  if (CALENDARIO_EQUIPO) q.set("add", CALENDARIO_EQUIPO);
  // Si ya tiene fecha y hora, la cita sale con ese horario (1 hora, hora de la Ciudad de México).
  const m = (l.videollamada ?? "").match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  if (m) {
    const inicio = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]));
    const fin = new Date(inicio.getTime() + 60 * 60 * 1000);
    const f = (d: Date) => d.toISOString().slice(0, 16).replace(/[-:]/g, "") + "00";
    q.set("dates", `${f(inicio)}/${f(fin)}`);
    q.set("ctz", "America/Mexico_City");
  }
  return `https://calendar.google.com/calendar/render?${q.toString()}`;
}

function waUrl(tel: string) {
  const d = tel.replace(/\D/g, "");
  return `https://wa.me/${d.length === 10 ? "52" + d : d}`;
}

type Modo = "cargando" | "compartido" | "local";

async function pedir(codigo: string, metodo: "GET" | "POST", cuerpo?: unknown) {
  const r = await fetch("/api/santiago/llamadas", {
    method: metodo,
    headers: { "x-codigo": codigo, ...(cuerpo ? { "Content-Type": "application/json" } : {}) },
    body: cuerpo ? JSON.stringify({ ...(cuerpo as object), reinicio: reinicioLocal() }) : undefined,
    cache: "no-store",
  });
  const d = await r.json().catch(() => null);
  return { ok: r.ok && !!d?.ok, status: r.status, datos: d };
}

const NOMBRE_ORIGEN: Record<string, string> = {
  "": "Todos los orígenes",
  PF: "Pulso Fino",
  W: "W (Alfredo Valencia / VENTAS EDGAR WE)",
  KT: "KT (Kingoftime / VENTAS EDGAR KT)",
  MDT: "Ventas vendedores MDT",
  ENT: "Tarjeta de otra persona (sin etiqueta)",
  TEPIC: "Tepic (proyectos de Solvera)",
};

export function SeguimientoVentas({
  hojas,
  codigo,
  salir,
}: {
  hojas: Record<string, string[][]>;
  codigo: string;
  salir: () => void;
}) {
  const [nuevos, setNuevos] = useState<Nuevo[]>([]);
  const cargarNuevos = useCallback(async () => {
    try {
      const r = await fetch("/api/santiago/nuevos", { headers: { "x-codigo": codigo }, cache: "no-store" });
      const d = await r.json().catch(() => null);
      if (r.ok && Array.isArray(d?.nuevos)) setNuevos(d.nuevos);
    } catch {}
  }, [codigo]);
  useEffect(() => {
    cargarNuevos();
    const t = setInterval(cargarNuevos, 60_000);
    return () => clearInterval(t);
  }, [cargarNuevos]);
  const [agregando, setAgregando] = useState(false);
  const registros = useMemo(() => armarRegistros(hojas, nuevos), [hojas, nuevos]);
  const anios = useMemo(
    () => [...new Set<number>([...ANIOS, ...registros.map((r) => r.anio)])].sort((a, b) => a - b),
    [registros],
  );
  const vinetas = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of registros) for (const o of r.origenes) if (o !== "ENT") m.set(o, (m.get(o) ?? 0) + 1);
    return [...m.keys()].sort((a, b) => ordenOrigen(a) - ordenOrigen(b) || a.localeCompare(b, "es"));
  }, [registros]);
  const quitarNuevo = async (id: string) => {
    const r = await fetch(`/api/santiago/nuevos?id=${encodeURIComponent(id)}`, { method: "DELETE", headers: { "x-codigo": codigo } }).catch(() => null);
    if (r?.ok) setNuevos((l) => l.filter((n) => n.id !== id));
    else setErrorRed("No se pudo quitar. Revisa tu internet e intenta otra vez.");
  };
  const [anio, setAnio] = useState<number>(2026);
  const [soloVarias, setSoloVarias] = useState(false);
  const [filtroOrigen, setFiltroOrigen] = useState<Origen | "">("");
  const [filtroCiudad, setFiltroCiudad] = useState("");
  const [filtroContacto, setFiltroContacto] = useState<"" | "si" | "no" | "s" | "ns">("");
  const [busca, setBusca] = useState("");
  const [llamadas, setLlamadas] = useState<Record<string, Llamada>>({});
  const [avisoGuardado, setAvisoGuardado] = useState(true);
  const [modo, setModo] = useState<Modo>("cargando");
  const [google, setGoogle] = useState(false);

  useEffect(() => {
    fetch("/api/santiago/reunion", { headers: { "x-codigo": codigo }, cache: "no-store" })
      .then((x) => x.json())
      .then((d) => setGoogle(!!d?.google))
      .catch(() => setGoogle(false));
  }, [codigo]);
  const [errorRed, setErrorRed] = useState("");
  const pendientes = useRef(new Set<string>());
  // Cambios hechos en este dispositivo que todavía no confirma la nube (sobreviven a cerrar la página).
  const [sinSubir, setSinSubir] = useState<Set<string>>(() => new Set());
  const sinSubirRef = useRef(new Set<string>());
  const [subiendo, setSubiendo] = useState(false);
  const [ultimoGuardado, setUltimoGuardado] = useState<Date | null>(null);
  const [avisoBoton, setAvisoBoton] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);

  const marcarSinSubir = useCallback((cambio: (s: Set<string>) => void) => {
    const s = new Set(sinSubirRef.current);
    cambio(s);
    sinSubirRef.current = s;
    setSinSubir(s);
    guardarSinSubir(s);
  }, []);

  // Sube a la nube lo que falte (lo marcado aquí y lo que no exista allá) y luego comprueba que sí quedó.
  const subirTodo = useCallback(async (): Promise<{ ok: boolean; n: number; texto: string }> => {
    const r = await pedir(codigo, "GET").catch(() => null);
    if (!r) return { ok: false, n: 0, texto: "Sin internet. Conéctate y vuelve a picar Guardar." };
    if (r.status === 503) return { ok: false, n: 0, texto: "La nube no está conectada. Avísale a Dirección." };
    if (!r.ok) return { ok: false, n: 0, texto: "No pude hablar con la nube. Vuelve a picar Guardar." };
    if (aplicarReinicio(r.datos.reinicio)) {
      sinSubirRef.current = new Set();
      setSinSubir(new Set());
      setLlamadas((r.datos.llamadas ?? {}) as Record<string, Llamada>);
      return { ok: true, n: Object.keys(r.datos.llamadas ?? {}).length, texto: "" };
    }
    const remoto = (r.datos.llamadas ?? {}) as Record<string, Llamada>;
    const local = leerLlamadas();
    const ids = Object.keys(local).filter((id) => !(id in remoto) || sinSubirRef.current.has(id));
    if (ids.length) {
      const w = await pedir(codigo, "POST", { cambios: Object.fromEntries(ids.map((id) => [id, local[id]])) }).catch(() => null);
      if (!w?.ok) return { ok: false, n: 0, texto: "No se guardó. Revisa tu internet y vuelve a picar Guardar." };
    }
    // Comprobación: lo leemos otra vez de la nube.
    const v = await pedir(codigo, "GET").catch(() => null);
    if (!v?.ok) return { ok: false, n: 0, texto: "Se mandó, pero no pude confirmarlo. Pica Guardar otra vez." };
    const nube = (v.datos.llamadas ?? {}) as Record<string, Llamada>;
    const igual = (a?: Llamada, b?: Llamada) =>
      !!a && !!b && (a.estatus ?? "") === (b.estatus ?? "") && (a.fecha ?? "") === (b.fecha ?? "") && (a.comentario ?? "") === (b.comentario ?? "");
    const faltan = ids.filter((id) => !igual(local[id], nube[id]));
    if (faltan.length) return { ok: false, n: 0, texto: `${faltan.length} cambio(s) no quedaron. Pica Guardar otra vez.` };
    // También se limpian marcas viejas que ya no existen en este dispositivo.
    marcarSinSubir((s) => [...s].forEach((id) => (ids.includes(id) || !(id in local)) && s.delete(id)));
    setUltimoGuardado(new Date());
    setErrorRed("");
    return { ok: true, n: Object.keys(nube).length, texto: "" };
  }, [codigo, marcarSinSubir]);

  const guardarAhora = async () => {
    if (subiendo) return;
    setSubiendo(true);
    setAvisoBoton(null);
    const res = await subirTodo();
    setSubiendo(false);
    setAvisoBoton(
      res.ok
        ? { tipo: "ok", texto: `✓ Guardado en la nube. ${res.n} cliente(s) con anotación; ya se ven desde cualquier equipo.` }
        : { tipo: "error", texto: res.texto },
    );
  };

  // Si quedan cambios sin subir, el navegador avisa antes de cerrar la página.
  useEffect(() => {
    const avisar = (e: BeforeUnloadEvent) => {
      if (sinSubirRef.current.size) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", avisar);
    return () => window.removeEventListener("beforeunload", avisar);
  }, []);

  // Traer lo compartido; si hay cosas anotadas solo en este dispositivo, subirlas.
  const sincronizar = useCallback(
    async (inicial: boolean) => {
      const r = await pedir(codigo, "GET").catch(() => null);
      if (!r || !r.ok) {
        if (inicial) {
          setLlamadas(leerLlamadas());
          setModo(r?.status === 503 ? "local" : "compartido");
          if (r && r.status !== 503) setErrorRed("No pude leer lo compartido. Reintentando…");
          if (!r) setErrorRed("Sin conexión. Reintentando…");
        }
        return;
      }
      setErrorRed("");
      const remoto = (r.datos.llamadas ?? {}) as Record<string, Llamada>;
      if (aplicarReinicio(r.datos.reinicio)) {
        sinSubirRef.current = new Set();
        setSinSubir(new Set());
        setLlamadas(remoto);
        guardarLlamadas(remoto);
        setModo("compartido");
        return;
      }
      // Se lee después de preguntar a la nube, por si otro llamado ya borró lo de este dispositivo.
      const local = leerLlamadas();
      if (inicial) {
        const guardados = leerSinSubir();
        sinSubirRef.current = guardados;
        setSinSubir(guardados);
        const soloLocal = Object.fromEntries(
          Object.entries(local).filter(([id]) => !(id in remoto) || guardados.has(id)),
        );
        let subio = false;
        if (Object.keys(soloLocal).length) {
          const w = await pedir(codigo, "POST", { cambios: soloLocal }).catch(() => null);
          subio = !!w?.ok;
          if (!subio) {
            marcarSinSubir((s) => Object.keys(soloLocal).forEach((id) => s.add(id)));
            setErrorRed("Hay cambios sin subir. Pica Guardar.");
          }
        }
        if (subio) marcarSinSubir((s) => Object.keys(soloLocal).forEach((id) => s.delete(id)));
        const juntas = { ...remoto, ...soloLocal };
        setLlamadas(juntas);
        guardarLlamadas(juntas);
        setModo("compartido");
        return;
      }
      setLlamadas((prev) => {
        const juntas = { ...prev };
        for (const [id, v] of Object.entries(remoto))
          if (!pendientes.current.has(id) && !sinSubirRef.current.has(id)) juntas[id] = v;
        guardarLlamadas(juntas);
        return juntas;
      });
    },
    [codigo, marcarSinSubir],
  );

  useEffect(() => {
    sincronizar(true);
    const t = setInterval(() => document.visibilityState === "visible" && sincronizar(false), 30_000);
    const alVolver = () => document.visibilityState === "visible" && sincronizar(false);
    document.addEventListener("visibilitychange", alVolver);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", alVolver);
    };
  }, [sincronizar]);

  const actualizar = (id: string, cambio: Partial<Llamada>) => {
    const nueva: Llamada = { ...(llamadas[id] ?? { fecha: "", estatus: "" }), ...cambio };
    const nuevas = { ...llamadas, [id]: nueva };
    setLlamadas(nuevas);
    setAvisoGuardado(guardarLlamadas(nuevas));
    setAvisoBoton(null);
    marcarSinSubir((s) => s.add(id));
    if (modo === "local") return;
    pendientes.current.add(id);
    pedir(codigo, "POST", { cambios: { [id]: nueva } })
      .then((r) => {
        if (r.ok) {
          setErrorRed("");
          setUltimoGuardado(new Date());
          // Solo se quita si nadie lo volvió a cambiar mientras viajaba.
          if (leerLlamadas()[id] && JSON.stringify(leerLlamadas()[id]) === JSON.stringify(nueva)) marcarSinSubir((s) => s.delete(id));
        } else setErrorRed("No se guardó en la nube. Pica Guardar.");
      })
      .catch(() => setErrorRed("Sin conexión. Pica Guardar cuando tengas internet."))
      .finally(() => pendientes.current.delete(id));
  };

  const porAnio = useMemo(() => {
    const m = new Map<number, Registro[]>();
    for (const a of anios) m.set(a, []);
    for (const r of registros) m.get(r.anio)?.push(r);
    return m;
  }, [registros, anios]);

  const filas = useMemo(() => {
    const q = sinAcentos(busca.trim());
    const lista = (porAnio.get(anio) ?? []).filter(
      (r) => (!soloVarias || r.compras > 1) && (!filtroOrigen || r.origenes.includes(filtroOrigen)) &&
        (!filtroCiudad || (r.ciudad || "Sin ciudad") === filtroCiudad) &&
        (!filtroContacto ||
          (filtroContacto === "ns"
            ? llamadas[r.id]?.estatus === "no-seguimiento"
            : filtroContacto === "s"
            ? llamadas[r.id]?.estatus === "seguimiento"
            : contactado(llamadas[r.id]) === (filtroContacto === "si"))),
    );
    if (!q) return lista;
    return lista.filter((r) =>
      sinAcentos(`${r.cliente} ${r.ciudad} ${r.celular} ${r.medio} ${r.numVenta} ${r.origenes.join(" ")} ${r.compras > 1 ? "mas de una compra" : ""}`).includes(q),
    );
  }, [porAnio, anio, busca, soloVarias, filtroOrigen, filtroCiudad, filtroContacto, llamadas]);

  // Ciudades del año (respetando el filtro de origen), de la que tiene más clientes a la que tiene menos.
  const ciudades = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of porAnio.get(anio) ?? []) {
      if (filtroOrigen && !r.origenes.includes(filtroOrigen)) continue;
      const c = r.ciudad || "Sin ciudad";
      m.set(c, (m.get(c) ?? 0) + 1);
    }
    return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "es"));
  }, [porAnio, anio, filtroOrigen]);

  // Numeración corrida del 1 en adelante dentro de cada año.
  const numero = useMemo(() => {
    const m = new Map<string, number>();
    for (const lista of porAnio.values()) lista.forEach((r, i) => m.set(r.id, i + 1));
    return m;
  }, [porAnio]);

  const conteo = (a: number) => {
    const lista = porAnio.get(a) ?? [];
    const seg = lista.filter((r) => llamadas[r.id]?.estatus === "seguimiento").length;
    return { total: lista.length, seg };
  };
  const c = conteo(anio);
  const nContactados = (porAnio.get(anio) ?? []).filter((r) => contactado(llamadas[r.id])).length;
  const nSinContactar = c.total - nContactados;
  const nNoSeguimiento = (porAnio.get(anio) ?? []).filter((r) => llamadas[r.id]?.estatus === "no-seguimiento").length;

  return (
    <main className="mx-auto w-full max-w-6xl px-4 pb-20 pt-5">
      <header className="flex items-start justify-between gap-3">
        <div>
          <p className="label text-solar">Privado</p>
          <h1 className="text-[26px] font-extrabold leading-tight">Clientes Comercializadora TRD</h1>
          <p className="text-[13px] text-muted">
            Registros de W, KT, MDT y grupos de Entregas (PF = Pulso Fino), por fecha de contacto. Sin pendientes.
          </p>
        </div>
        <button className="btn !min-h-[38px] flex-none !px-3.5 !py-2 text-[13px]" onClick={salir}>
          Salir
        </button>
      </header>

      <section className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3" aria-label="Resumen de contacto">
        {(
          [
            ["si", "Contactados", nContactados, "border-ink text-ink", "bg-ink"],
            ["no", "Sin contactar", nSinContactar, "border-bad text-bad", "bg-bad"],
            ["s", "Seguimiento", c.seg, "border-ok text-ok", "bg-ok"],
            ["ns", "No seguimiento", nNoSeguimiento, "border-warn text-warn", "bg-warn"],
          ] as const
        ).map(([clave, titulo, n, color, fondo]) => {
          const activo = filtroContacto === clave;
          return (
            <button
              key={clave}
              type="button"
              onClick={() => setFiltroContacto(activo ? "" : clave)}
              aria-pressed={activo}
              className={`min-w-0 rounded-2xl border-2 px-2.5 py-3 text-left transition-colors sm:px-4 ${
                activo ? `${fondo} border-transparent text-white` : `bg-white ${color}`
              }`}
            >
              <span className="block text-[11.5px] font-bold uppercase leading-tight tracking-[0.04em] sm:text-[13px]">{titulo}</span>
              <span className="block text-[28px] font-extrabold leading-tight sm:text-[32px]">{n}</span>
              <span className={`block text-[12.5px] font-semibold ${activo ? "text-white" : "text-muted"}`}>
                {activo ? "Mostrando solo estos · pica para ver todos" : `de ${c.total} · pica para verlos`}
              </span>
            </button>
          );
        })}
      </section>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <div className="inline-flex rounded-full border border-line2 bg-white p-1" role="tablist" aria-label="Año">
          {anios.map((a) => (
            <button
              key={a}
              role="tab"
              aria-selected={anio === a}
              onClick={() => setAnio(a)}
              className={`rounded-full px-5 py-2 text-[14px] font-bold transition-colors ${
                anio === a ? "bg-ink text-white" : "text-ink"
              }`}
            >
              Año {a} <span className={anio === a ? "text-solar3" : "text-muted"}>{conteo(a).total}</span>
            </button>
          ))}
        </div>
        <p className="text-[13px] text-muted">
          <span className="font-bold text-ok">{c.seg}</span> con seguimiento de {c.total}
        </p>
      </div>

      <BarraGuardar
        sinSubir={sinSubir.size}
        subiendo={subiendo}
        ultimo={ultimoGuardado}
        aviso={avisoBoton}
        error={modo === "local" ? "La nube no está conectada: lo que marques se queda solo aquí." : errorRed}
        guardar={guardarAhora}
      />

      <button
        type="button"
        onClick={() => setAgregando(true)}
        className="mt-3 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-solar px-5 text-[15px] font-bold text-white sm:w-auto"
      >
        ＋ Agregar seguimiento
      </button>
      {agregando && (
        <VentanaNuevo
          codigo={codigo}
          vinetas={vinetas}
          ciudades={[...new Set(registros.map((r) => r.ciudad).filter(Boolean))].sort((a, b) => a.localeCompare(b, "es"))}
          cerrar={() => setAgregando(false)}
          listo={(n) => {
            setNuevos((l) => [...l.filter((x) => x.id !== n.id), n]);
            setAnio(+n.fecha.slice(0, 4));
            setFiltroOrigen("");
            setFiltroCiudad("");
            setFiltroContacto("");
            setBusca(n.cliente);
          }}
        />
      )}

      <input
        type="search"
        value={busca}
        onChange={(e) => setBusca(e.target.value)}
        placeholder="Buscar cliente, ciudad o celular…"
        aria-label="Buscar"
        className="mt-3 w-full rounded-2xl border border-line2 bg-white px-4 py-3 text-base outline-none focus:border-solar sm:max-w-md"
      />
      <div className="mt-3 flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtrar por origen">
        <span className="mr-1 text-[13px] font-semibold text-muted">Origen:</span>
        {(["", ...vinetas] as (Origen | "")[]).map((o) => {
          const n = (porAnio.get(anio) ?? []).filter((r) => !o || r.origenes.includes(o)).length;
          if (o && !n) return null;
          return (
            <button
              key={o || "todos"}
              type="button"
              onClick={() => setFiltroOrigen(o)}
              aria-pressed={filtroOrigen === o}
              title={NOMBRE_ORIGEN[o] ?? `Viñeta ${o}`}
              className={`rounded-full border px-3 py-1.5 text-[13px] font-bold ${
                filtroOrigen === o ? "border-ink bg-ink text-white" : "border-line2 bg-white text-ink"
              }`}
            >
              {o || "Todos"} <span className={filtroOrigen === o ? "text-solar3" : "text-muted"}>{n}</span>
            </button>
          );
        })}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <label htmlFor="filtro-ciudad" className="text-[13px] font-semibold text-muted">
          Ciudad:
        </label>
        <select
          id="filtro-ciudad"
          value={filtroCiudad}
          onChange={(e) => setFiltroCiudad(e.target.value)}
          className={`rounded-full border px-3 py-1.5 text-[13px] font-bold outline-none focus:border-solar ${
            filtroCiudad ? "border-ink bg-ink text-white" : "border-line2 bg-white text-ink"
          }`}
        >
          <option value="">Todas las ciudades</option>
          {filtroCiudad && !ciudades.some(([c]) => c === filtroCiudad) && <option value={filtroCiudad}>{filtroCiudad} (0)</option>}
          {ciudades.map(([c, n]) => (
            <option key={c} value={c}>
              {c} ({n})
            </option>
          ))}
        </select>
        {filtroCiudad && (
          <button type="button" onClick={() => setFiltroCiudad("")} className="text-[13px] font-semibold text-muted underline">
            Quitar
          </button>
        )}
      </div>
      <label className="mt-2 flex w-fit cursor-pointer items-center gap-2 text-[14px] font-semibold">
        <input type="checkbox" checked={soloVarias} onChange={(e) => setSoloVarias(e.target.checked)} className="h-4 w-4 accent-solar" />
        Solo clientes con más de una compra
      </label>

      {!avisoGuardado && (
        <p className="mt-2 text-sm font-semibold text-bad">
          Este navegador no deja guardar cambios (¿modo incógnito?). Lo que anotes se perderá al cerrar.
        </p>
      )}

      <div className="mt-3 overflow-x-auto rounded-2xl border border-line bg-white">
        <table className="w-full min-w-[1950px] border-collapse text-left text-[14px]">
          <thead>
            <tr className="border-b border-line bg-[#faf8f5] text-[12px] uppercase tracking-[0.08em] text-muted">
              <th className="px-3 py-3 font-bold">No.</th>
              <th className="px-3 py-3 font-bold">Fecha de contacto</th>
              <th className="px-3 py-3 font-bold">Medio</th>
              <th className="px-3 py-3 font-bold">Cliente</th>
              <th className="px-3 py-3 font-bold">Celular</th>
              <th className="px-3 py-3 font-bold">Ciudad</th>
              <th className="px-3 py-3 font-bold">Fecha de llamada</th>
              <th className="px-3 py-3 font-bold">Estatus de llamada</th>
              <th className="px-3 py-3 font-bold">Producto ofrecido</th>
              <th className="px-3 py-3 font-bold">Precio</th>
              <th className="px-3 py-3 font-bold">Videollamada (fecha y hora)</th>
              <th className="px-3 py-3 font-bold">Comentarios</th>
              <th className="px-3 py-3 font-bold">Calendario</th>
            </tr>
          </thead>
          <tbody>
            {filas.map((r) => {
              const l: Llamada = llamadas[r.id] ?? { fecha: "", estatus: "" as Estatus };
              return (
                <tr key={r.id} className="border-b border-line last:border-0">
                  <td className="whitespace-nowrap px-3 py-2.5">
                    {r.origenes.filter((o) => o !== "ENT").map((o) => (
                      <span
                        key={o}
                        className={`mr-1 rounded-full px-1.5 py-0.5 text-[10.5px] font-bold ${o === "PF" ? "bg-peach text-solar" : ordenOrigen(o) ? "bg-[#f2f2f2] text-muted" : "bg-solar text-white"}`}
                      >
                        {o}
                      </span>
                    ))}
                    <span className="font-semibold">{numero.get(r.id)}</span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-muted">{fechaCorta(r.fechaContacto) || "—"}</td>
                  <td className="px-3 py-2.5 text-muted">{r.medio}</td>
                  <td className="px-3 py-2.5 font-semibold">
                    {r.cliente}
                    {r.agregado && <QuitarNuevo quitar={() => quitarNuevo(r.id)} />}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5">
                    {r.celular ? (
                      <a href={waUrl(r.celular)} target="_blank" rel="noopener" className="text-ok underline-offset-2 hover:underline">
                        {r.celular}
                      </a>
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </td>
                  <td className="px-3 py-2.5">{r.ciudad}</td>
                  <td className="px-3 py-1.5">
                    <input
                      type="date"
                      value={l.fecha}
                      onChange={(e) => actualizar(r.id, { fecha: e.target.value })}
                      aria-label={`Fecha de llamada a ${r.cliente}`}
                      className="w-[150px] rounded-lg border border-transparent bg-transparent px-1.5 py-1 text-[14px] outline-none hover:border-line2 focus:border-solar"
                    />
                  </td>
                  <td className="px-3 py-1.5">
                    <SelectorEstatus valor={l.estatus} cambiar={(estatus) => actualizar(r.id, { estatus })} cliente={r.cliente} />
                  </td>
                  <td className="px-3 py-1.5">
                    <select
                      value={l.producto && PRODUCTOS.includes(l.producto) ? l.producto : ""}
                      onChange={(e) => actualizar(r.id, { producto: e.target.value })}
                      aria-label={`Producto ofrecido a ${r.cliente}`}
                      className={`w-[240px] rounded-lg border border-transparent bg-transparent px-1.5 py-1 text-[14px] outline-none hover:border-line2 focus:border-solar ${l.producto ? "" : "text-muted"}`}
                    >
                      <option value="">Elegir…</option>
                      {PRODUCTOS.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-3 py-1.5">
                    <Precio l={l} elegirNivel={(nivelWeb) => actualizar(r.id, { nivelWeb })} cliente={r.cliente} />
                  </td>
                  <td className="px-3 py-1.5">
                    <input
                      type="datetime-local"
                      value={l.videollamada ?? ""}
                      onChange={(e) => actualizar(r.id, { videollamada: e.target.value })}
                      aria-label={`Fecha y hora de la videollamada con ${r.cliente}`}
                      className="w-[200px] rounded-lg border border-transparent bg-transparent px-1.5 py-1 text-[14px] outline-none hover:border-line2 focus:border-solar"
                    />
                  </td>
                  <td className="px-3 py-1.5">
                    {r.compras > 1 && (
                      <p className="mb-1 whitespace-nowrap text-[12.5px] font-bold text-solar">
                        ★ Más de una compra ({r.compras})
                      </p>
                    )}
                    {r.nota && <p className="mb-1 whitespace-nowrap text-[12.5px] text-muted">{r.nota}</p>}
                    <Comentario
                      valor={l.comentario ?? ""}
                      guardar={(comentario) => actualizar(r.id, { comentario })}
                      cliente={r.cliente}
                    />
                  </td>
                  <td className="px-3 py-1.5">
                    <AgendarMeet
                      r={r}
                      l={l}
                      codigo={codigo}
                      google={google}
                      guardar={(cambio) => actualizar(r.id, cambio)}
                    />
                  </td>
                </tr>
              );
            })}
            {filas.length === 0 && (
              <tr>
                <td colSpan={13} className="px-3 py-8 text-center text-muted">
                  No hay registros.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-[12.5px] text-muted">Los cambios se guardan solos. Lo que anoten otros aparece al recargar o cada 30 segundos.</p>
    </main>
  );
}

const ESTILO: Record<Exclude<Estatus, "">, string> = {
  "no-seguimiento": "bg-red-100 text-red-800 border-red-200",
  seguimiento: "bg-green-100 text-green-800 border-green-200",
};

function SelectorEstatus({ valor, cambiar, cliente }: { valor: Estatus; cambiar: (e: Estatus) => void; cliente: string }) {
  return (
    <div className="flex gap-1.5" role="radiogroup" aria-label={`Estatus de llamada de ${cliente}`}>
      {(
        [
          ["no-seguimiento", "No seguimiento"],
          ["seguimiento", "Seguimiento"],
        ] as const
      ).map(([id, texto]) => {
        const activo = valor === id;
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={activo}
            onClick={() => cambiar(activo ? "" : id)}
            className={`whitespace-nowrap rounded-full border px-2.5 py-1 text-[12px] font-bold transition-colors ${
              activo ? ESTILO[id] : "border-line2 bg-transparent text-muted hover:text-ink"
            }`}
          >
            {texto}
          </button>
        );
      })}
    </div>
  );
}

const BOTON =
  "inline-flex whitespace-nowrap rounded-full border border-line2 px-3 py-1 text-[12.5px] font-bold text-ink hover:border-solar hover:text-solar disabled:opacity-60";

function fechaBonita(v?: string) {
  const m = (v ?? "").match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  if (!m) return "";
  const meses = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  return `${+m[3]} de ${meses[+m[2] - 1]} a las ${m[4]}:${m[5]}`;
}

function tituloInicial(r: Registro, l: Llamada) {
  return l.meetTitulo || `Videollamada · ${r.cliente}${l.producto && PRODUCTOS.includes(l.producto) ? ` · ${l.producto}` : ""}`;
}

/**
 * Con Google conectado: abre una ventana donde Edgar pone nombre, fecha y hora, crea la
 * reunión de Meet (Dirección organiza, Edgar invitado, transcripción automática) y luego
 * le enseña la liga con botones para copiarla y mandársela al cliente.
 * Sin Google: abre Google Calendar con los datos llenos.
 */
function AgendarMeet({
  r,
  l,
  codigo,
  google,
  guardar,
}: {
  r: Registro;
  l: Llamada;
  codigo: string;
  google: boolean;
  guardar: (c: Partial<Llamada>) => void;
}) {
  const [abierta, setAbierta] = useState(false);

  if (l.meet) {
    return (
      <div className="grid w-[170px] gap-1 text-[12.5px]">
        <span className="font-bold text-ok">✓ Meet agendado</span>
        {l.meetTitulo && <span className="truncate text-muted" title={l.meetTitulo}>{l.meetTitulo}</span>}
        <button type="button" onClick={() => setAbierta(true)} className={`${BOTON} !border-ok !text-ok`}>
          🔗 Compartir link
        </button>
        <a href={l.meet} target="_blank" rel="noopener" className="font-semibold text-ink underline-offset-2 hover:underline">
          Abrir Meet
        </a>
        {abierta && <VentanaMeet r={r} l={l} codigo={codigo} guardar={guardar} cerrar={() => setAbierta(false)} />}
      </div>
    );
  }

  if (!google) {
    return (
      <a href={calendarioUrl(r, l)} target="_blank" rel="noopener" className={BOTON}>
        Agendar
      </a>
    );
  }

  return (
    <div className="grid w-[170px] gap-1">
      <button type="button" onClick={() => setAbierta(true)} className={BOTON}>
        Agendar Meet
      </button>
      {abierta && <VentanaMeet r={r} l={l} codigo={codigo} guardar={guardar} cerrar={() => setAbierta(false)} />}
    </div>
  );
}

function VentanaMeet({
  r,
  l,
  codigo,
  guardar,
  cerrar,
}: {
  r: Registro;
  l: Llamada;
  codigo: string;
  guardar: (c: Partial<Llamada>) => void;
  cerrar: () => void;
}) {
  const [titulo, setTitulo] = useState(tituloInicial(r, l));
  const [inicio, setInicio] = useState(l.videollamada ?? "");
  const [creada, setCreada] = useState<{ meet: string; evento: string; titulo: string; inicio: string } | null>(
    l.meet ? { meet: l.meet, evento: l.meetEvento ?? "", titulo: tituloInicial(r, l), inicio: l.videollamada ?? "" } : null,
  );
  const [estado, setEstado] = useState<"" | "creando">("");
  const [msg, setMsg] = useState("");
  const [copiado, setCopiado] = useState(false);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && cerrar();
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [cerrar]);

  const crear = async () => {
    const nombre = titulo.replace(/\s+/g, " ").trim();
    if (!nombre) return setMsg("Escribe el nombre de la reunión.");
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(inicio)) return setMsg("Elige la fecha y la hora.");
    setEstado("creando");
    setMsg("");
    try {
      const p = precioDe(l.producto, l.nivelWeb);
      const res = await fetch("/api/santiago/reunion", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-codigo": codigo },
        body: JSON.stringify({
          titulo: nombre,
          inicio: inicio.slice(0, 16),
          cliente: r.cliente,
          celular: r.celular,
          ciudad: r.ciudad,
          producto: l.producto && PRODUCTOS.includes(l.producto) ? `${l.producto}${l.nivelWeb ? ` (${l.nivelWeb})` : ""}` : "",
          precio: p ? `${p.precio}${p.nota ? ` (${p.nota})` : ""}` : "",
          comentario: l.comentario ?? "",
        }),
      });
      const d = await res.json().catch(() => null);
      if (!res.ok || !d?.meet) throw new Error(d?.error || "No se pudo crear la reunión.");
      guardar({ meet: d.meet, meetEvento: d.evento ?? "", meetTitulo: nombre, videollamada: inicio.slice(0, 16) });
      setCreada({ meet: d.meet, evento: d.evento ?? "", titulo: nombre, inicio: inicio.slice(0, 16) });
      if (d.aviso) setMsg(d.aviso);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "No se pudo crear la reunión.");
    } finally {
      setEstado("");
    }
  };

  const nombreCliente = r.cliente.split(" ")[0];
  const texto = creada
    ? `Hola ${nombreCliente}, te comparto la liga de nuestra videollamada "${creada.titulo}"${
        fechaBonita(creada.inicio) ? ` del ${fechaBonita(creada.inicio)} (hora del centro de México)` : ""
      }:\n${creada.meet}`
    : "";

  const copiar = async () => {
    if (!creada) return;
    try {
      await navigator.clipboard.writeText(creada.meet);
    } catch {
      const t = document.createElement("textarea");
      t.value = creada.meet;
      document.body.appendChild(t);
      t.select();
      document.execCommand("copy");
      t.remove();
    }
    setCopiado(true);
    setTimeout(() => setCopiado(false), 2500);
  };
  const compartir = async () => {
    try {
      await navigator.share({ title: creada?.titulo, text: texto });
    } catch {}
  };
  const puedeCompartir = typeof navigator !== "undefined" && typeof navigator.share === "function";
  const boton = "flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full px-4 text-[15px] font-bold";

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-3 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label={creada ? "Compartir link de la reunión" : "Agendar reunión de Meet"}
      onClick={(e) => e.target === e.currentTarget && cerrar()}
    >
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-3xl bg-white p-5 text-left shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="label text-solar">{creada ? "Reunión lista" : "Agendar Meet"}</p>
            <h2 className="text-[20px] font-extrabold leading-tight">{r.cliente}</h2>
          </div>
          <button type="button" onClick={cerrar} className="rounded-full border border-line2 px-3 py-1 text-[13px] font-bold">
            Cerrar
          </button>
        </div>

        {!creada ? (
          <div className="mt-4 grid gap-3">
            <label className="grid gap-1 text-[13px] font-bold">
              Nombre de la reunión
              <input
                type="text"
                value={titulo}
                maxLength={120}
                onChange={(e) => setTitulo(e.target.value)}
                className="rounded-xl border border-line2 px-3 py-2.5 text-[15px] font-normal outline-none focus:border-solar"
              />
            </label>
            <label className="grid gap-1 text-[13px] font-bold">
              Fecha y hora (hora del centro de México)
              <input
                type="datetime-local"
                value={inicio}
                onChange={(e) => setInicio(e.target.value)}
                className="rounded-xl border border-line2 px-3 py-2.5 text-[15px] font-normal outline-none focus:border-solar"
              />
            </label>
            <p className="text-[12.5px] text-muted">Dura 1 hora. Edgar queda invitado y la transcripción se activa sola.</p>
            <button type="button" onClick={crear} disabled={estado === "creando"} className={`${boton} bg-solar text-white disabled:opacity-60`}>
              {estado === "creando" ? "Creando reunión…" : "Crear reunión"}
            </button>
            {msg && <p className="text-[13px] font-semibold text-warn">{msg}</p>}
          </div>
        ) : (
          <div className="mt-4 grid gap-3">
            <div className="rounded-2xl bg-peach p-3">
              <p className="text-[14px] font-bold">{creada.titulo}</p>
              {fechaBonita(creada.inicio) && <p className="text-[13px] text-muted">{fechaBonita(creada.inicio)}</p>}
              <p className="mt-2 break-all text-[16px] font-bold text-ink">{creada.meet}</p>
            </div>
            <button type="button" onClick={copiar} className={`${boton} border-2 border-ink text-ink`}>
              {copiado ? "✓ Link copiado" : "📋 Copiar link"}
            </button>
            <a
              href={`${r.celular ? waUrl(r.celular) : "https://wa.me/"}?text=${encodeURIComponent(texto)}`}
              target="_blank"
              rel="noopener"
              className={`${boton} bg-ok text-white`}
            >
              💬 Mandar por WhatsApp{r.celular ? " al cliente" : ""}
            </a>
            <a
              href={`mailto:?subject=${encodeURIComponent(creada.titulo)}&body=${encodeURIComponent(texto)}`}
              className={`${boton} border-2 border-line2 text-ink`}
            >
              ✉️ Mandar por correo
            </a>
            {puedeCompartir && (
              <button type="button" onClick={compartir} className={`${boton} border-2 border-line2 text-ink`}>
                📤 Compartir por otra app
              </button>
            )}
            <div className="flex flex-wrap justify-center gap-4 text-[13px] font-semibold">
              <a href={creada.meet} target="_blank" rel="noopener" className="underline-offset-2 hover:underline">
                Abrir Meet
              </a>
              {creada.evento && (
                <a href={creada.evento} target="_blank" rel="noopener" className="text-muted underline-offset-2 hover:underline">
                  Ver en calendario
                </a>
              )}
            </div>
            {msg && <p className="text-[13px] font-semibold text-warn">{msg}</p>}
          </div>
        )}
      </div>
    </div>
  );
}

/** "Quitar" con confirmación en la misma fila (sin ventanas del navegador). */
function QuitarNuevo({ quitar }: { quitar: () => void }) {
  const [seguro, setSeguro] = useState(false);
  return (
    <span className="mt-1 flex items-center gap-2 text-[12px] font-semibold">
      <span className="rounded-full bg-peach px-1.5 py-0.5 text-solar">Agregado</span>
      {seguro ? (
        <>
          <button type="button" onClick={quitar} className="text-bad underline">
            Sí, quitar
          </button>
          <button type="button" onClick={() => setSeguro(false)} className="text-muted underline">
            No
          </button>
        </>
      ) : (
        <button type="button" onClick={() => setSeguro(true)} className="text-muted underline">
          Quitar
        </button>
      )}
    </span>
  );
}

/** Ventana para que Santiago agregue un seguimiento nuevo con la viñeta que quiera. */
function VentanaNuevo({
  codigo,
  vinetas,
  ciudades,
  cerrar,
  listo,
}: {
  codigo: string;
  vinetas: string[];
  ciudades: string[];
  cerrar: () => void;
  listo: (n: Nuevo) => void;
}) {
  const [cliente, setCliente] = useState("");
  const [celular, setCelular] = useState("");
  const [ciudad, setCiudad] = useState("");
  const [vineta, setVineta] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && cerrar();
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [cerrar]);

  const agregar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cliente.trim()) return setMsg("Escribe el nombre.");
    if (!vineta.trim()) return setMsg("Escribe o elige la viñeta.");
    setEnviando(true);
    setMsg("");
    try {
      const r = await fetch("/api/santiago/nuevos", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-codigo": codigo },
        body: JSON.stringify({ cliente, celular, ciudad, vineta }),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok || !d?.nuevo) throw new Error(d?.error || "No se pudo agregar.");
      listo(d.nuevo);
      cerrar();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "No se pudo agregar.");
    } finally {
      setEnviando(false);
    }
  };

  const campo = "rounded-xl border border-line2 px-3 py-2.5 text-[16px] font-normal outline-none focus:border-solar";
  const sugeridas = vinetas.filter((v) => v !== "ENT");
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-3 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label="Agregar seguimiento"
      onClick={(e) => e.target === e.currentTarget && cerrar()}
    >
      <form onSubmit={agregar} className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-3xl bg-white p-5 text-left shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="label text-solar">Nuevo</p>
            <h2 className="text-[20px] font-extrabold leading-tight">Agregar seguimiento</h2>
          </div>
          <button type="button" onClick={cerrar} className="rounded-full border border-line2 px-3 py-1 text-[13px] font-bold">
            Cerrar
          </button>
        </div>
        <div className="mt-4 grid gap-3">
          <label className="grid gap-1 text-[13px] font-bold">
            Nombre
            <input value={cliente} onChange={(e) => setCliente(e.target.value)} maxLength={100} className={campo} placeholder="Persona o empresa" />
          </label>
          <label className="grid gap-1 text-[13px] font-bold">
            Celular (opcional)
            <input value={celular} onChange={(e) => setCelular(e.target.value)} maxLength={40} inputMode="tel" className={campo} placeholder="10 dígitos" />
          </label>
          <label className="grid gap-1 text-[13px] font-bold">
            Ciudad
            <input value={ciudad} onChange={(e) => setCiudad(e.target.value)} maxLength={60} list="ciudades-nuevo" className={campo} placeholder="Ej. Monterrey" />
            <datalist id="ciudades-nuevo">
              {ciudades.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </label>
          <label className="grid gap-1 text-[13px] font-bold">
            Viñeta
            <input
              value={vineta}
              onChange={(e) => setVineta(e.target.value.toUpperCase())}
              maxLength={15}
              className={campo}
              placeholder="Escribe una nueva o elige abajo"
            />
          </label>
          {sugeridas.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {sugeridas.map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setVineta(v)}
                  aria-pressed={vineta === v}
                  className={`rounded-full border px-3 py-1.5 text-[13px] font-bold ${vineta === v ? "border-ink bg-ink text-white" : "border-line2 bg-white text-ink"}`}
                >
                  {v}
                </button>
              ))}
            </div>
          )}
          <button
            type="submit"
            disabled={enviando}
            className="flex min-h-[46px] w-full items-center justify-center rounded-full bg-solar px-4 text-[15px] font-bold text-white disabled:opacity-60"
          >
            {enviando ? "Agregando…" : "Agregar"}
          </button>
          {msg && <p className="text-[13px] font-semibold text-warn">{msg}</p>}
          <p className="text-[12.5px] text-muted">Se guarda en la nube y lo ven todos los que entran al tablero.</p>
        </div>
      </form>
    </div>
  );
}

/** Texto libre que se guarda al salir del campo (no en cada tecla). */
function Comentario({ valor, guardar, cliente }: { valor: string; guardar: (v: string) => void; cliente: string }) {
  const [texto, setTexto] = useState(valor);
  useEffect(() => setTexto(valor), [valor]);
  return (
    <input
      type="text"
      value={texto}
      onChange={(e) => setTexto(e.target.value)}
      onBlur={() => texto !== valor && guardar(texto.slice(0, 500))}
      onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
      placeholder="Escribe un comentario…"
      aria-label={`Comentarios sobre ${cliente}`}
      className="w-[240px] rounded-lg border border-transparent bg-transparent px-1.5 py-1 text-[14px] outline-none placeholder:text-line2 hover:border-line2 focus:border-solar"
    />
  );
}

function Precio({ l, elegirNivel, cliente }: { l: Llamada; elegirNivel: (n: string) => void; cliente: string }) {
  const p = precioDe(l.producto, l.nivelWeb);
  return (
    <div className="w-[190px]">
      {l.producto === PRODUCTO_WEB && (
        <select
          value={l.nivelWeb ?? ""}
          onChange={(e) => elegirNivel(e.target.value)}
          aria-label={`Nivel de página web para ${cliente}`}
          className={`mb-0.5 w-full rounded-lg border border-line2 bg-transparent px-1.5 py-1 text-[13px] outline-none focus:border-solar ${l.nivelWeb ? "" : "text-muted"}`}
        >
          <option value="">Elegir nivel…</option>
          {NIVELES_WEB.map((n) => (
            <option key={n.nombre} value={n.nombre}>
              {n.nombre} · {n.precio}
            </option>
          ))}
        </select>
      )}
      {p ? (
        <p className="leading-tight">
          <span className="font-bold">{p.precio}</span>
          {p.nota && <span className="block text-[11.5px] text-muted">{p.nota}</span>}
        </p>
      ) : (
        l.producto !== PRODUCTO_WEB && <span className="text-muted">—</span>
      )}
    </div>
  );
}

function BarraGuardar({
  sinSubir,
  subiendo,
  ultimo,
  aviso,
  error,
  guardar,
}: {
  sinSubir: number;
  subiendo: boolean;
  ultimo: Date | null;
  aviso: { tipo: "ok" | "error"; texto: string } | null;
  error: string;
  guardar: () => void;
}) {
  const hora = (d: Date) => d.toLocaleTimeString("es-MX", { hour: "numeric", minute: "2-digit" });
  const pendiente = sinSubir > 0;
  const estado = subiendo
    ? { color: "text-muted", texto: "Guardando en la nube…" }
    : aviso
      ? { color: aviso.tipo === "ok" ? "text-ok" : "text-bad", texto: aviso.texto }
      : error
        ? { color: "text-bad", texto: error }
        : pendiente
          ? { color: "text-warn", texto: `Tienes ${sinSubir} cambio(s) sin guardar en la nube.` }
          : { color: "text-ok", texto: ultimo ? `✓ Todo guardado en la nube (${hora(ultimo)}).` : "✓ Todo guardado en la nube." };
  return (
    <div
      className={`sticky top-2 z-20 mt-3 flex flex-wrap items-center gap-3 rounded-2xl border-2 bg-white px-4 py-3 shadow-sm ${
        pendiente || error || aviso?.tipo === "error" ? "border-warn" : "border-ok"
      }`}
    >
      <button
        type="button"
        onClick={guardar}
        disabled={subiendo}
        className={`min-h-[48px] rounded-full px-6 text-[16px] font-extrabold text-white transition-colors disabled:opacity-60 ${
          pendiente || error ? "bg-solar" : "bg-ok"
        }`}
      >
        {subiendo ? "Guardando…" : pendiente ? `💾 Guardar (${sinSubir})` : "💾 Guardar"}
      </button>
      <p className={`min-w-0 flex-1 text-[14px] font-semibold ${estado.color}`} role="status" aria-live="polite">
        {estado.texto}
      </p>
    </div>
  );
}
