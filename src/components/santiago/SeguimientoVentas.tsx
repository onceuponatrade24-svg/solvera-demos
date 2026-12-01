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
  leerLlamadas,
  type Estatus,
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
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
    cache: "no-store",
  });
  const d = await r.json().catch(() => null);
  return { ok: r.ok && !!d?.ok, status: r.status, datos: d };
}

const NOMBRE_ORIGEN: Record<Origen | "", string> = {
  "": "Todos los orígenes",
  PF: "Pulso Fino",
  W: "W (Alfredo Valencia / VENTAS EDGAR WE)",
  KT: "KT (Kingoftime / VENTAS EDGAR KT)",
  MDT: "Ventas vendedores MDT",
  ENT: "Tarjeta de otra persona (sin etiqueta)",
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
  const registros = useMemo(() => armarRegistros(hojas), [hojas]);
  const [anio, setAnio] = useState<number>(2026);
  const [soloVarias, setSoloVarias] = useState(false);
  const [filtroOrigen, setFiltroOrigen] = useState<Origen | "">("");
  const [filtroCiudad, setFiltroCiudad] = useState("");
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

  // Traer lo compartido; si hay cosas anotadas solo en este dispositivo, subirlas.
  const sincronizar = useCallback(
    async (inicial: boolean) => {
      const local = leerLlamadas();
      const r = await pedir(codigo, "GET").catch(() => null);
      if (!r || !r.ok) {
        if (inicial) {
          setLlamadas(local);
          setModo(r?.status === 503 ? "local" : "compartido");
          if (r && r.status !== 503) setErrorRed("No pude leer lo compartido. Reintentando…");
          if (!r) setErrorRed("Sin conexión. Reintentando…");
        }
        return;
      }
      setErrorRed("");
      const remoto = (r.datos.llamadas ?? {}) as Record<string, Llamada>;
      if (inicial) {
        const soloLocal = Object.fromEntries(Object.entries(local).filter(([id]) => !(id in remoto)));
        if (Object.keys(soloLocal).length) await pedir(codigo, "POST", { cambios: soloLocal }).catch(() => null);
        const juntas = { ...soloLocal, ...remoto };
        setLlamadas(juntas);
        guardarLlamadas(juntas);
        setModo("compartido");
        return;
      }
      setLlamadas((prev) => {
        const juntas = { ...prev };
        for (const [id, v] of Object.entries(remoto)) if (!pendientes.current.has(id)) juntas[id] = v;
        guardarLlamadas(juntas);
        return juntas;
      });
    },
    [codigo],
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
    if (modo === "local") return;
    pendientes.current.add(id);
    pedir(codigo, "POST", { cambios: { [id]: nueva } })
      .then((r) => setErrorRed(r.ok ? "" : "No se guardó en lo compartido. Revisa tu internet."))
      .catch(() => setErrorRed("Sin conexión: el cambio quedó solo en este dispositivo."))
      .finally(() => pendientes.current.delete(id));
  };

  const porAnio = useMemo(() => {
    const m = new Map<number, Registro[]>();
    for (const a of ANIOS) m.set(a, []);
    for (const r of registros) m.get(r.anio)?.push(r);
    return m;
  }, [registros]);

  const filas = useMemo(() => {
    const q = sinAcentos(busca.trim());
    const lista = (porAnio.get(anio) ?? []).filter(
      (r) => (!soloVarias || r.compras > 1) && (!filtroOrigen || r.origenes.includes(filtroOrigen)) &&
        (!filtroCiudad || (r.ciudad || "Sin ciudad") === filtroCiudad),
    );
    if (!q) return lista;
    return lista.filter((r) =>
      sinAcentos(`${r.cliente} ${r.ciudad} ${r.celular} ${r.medio} ${r.numVenta} ${r.origenes.join(" ")} ${r.compras > 1 ? "mas de una compra" : ""}`).includes(q),
    );
  }, [porAnio, anio, busca, soloVarias, filtroOrigen, filtroCiudad]);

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

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <div className="inline-flex rounded-full border border-line2 bg-white p-1" role="tablist" aria-label="Año">
          {ANIOS.map((a) => (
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
        <p className={`text-[12.5px] font-semibold ${modo === "compartido" && !errorRed ? "text-ok" : "text-warn"}`}>
          {modo === "cargando"
            ? "Cargando anotaciones…"
            : modo === "compartido"
              ? errorRed || "● Guardado compartido: todos ven lo mismo"
              : "Guardado solo en este dispositivo"}
        </p>
      </div>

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
        {(["", "PF", "W", "KT", "MDT"] as (Origen | "")[]).map((o) => {
          const n = (porAnio.get(anio) ?? []).filter((r) => !o || r.origenes.includes(o)).length;
          if (o && !n) return null;
          return (
            <button
              key={o || "todos"}
              type="button"
              onClick={() => setFiltroOrigen(o)}
              aria-pressed={filtroOrigen === o}
              title={NOMBRE_ORIGEN[o]}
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
                        className={`mr-1 rounded-full px-1.5 py-0.5 text-[10.5px] font-bold ${o === "PF" ? "bg-peach text-solar" : "bg-[#f2f2f2] text-muted"}`}
                      >
                        {o}
                      </span>
                    ))}
                    <span className="font-semibold">{numero.get(r.id)}</span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-muted">{fechaCorta(r.fechaContacto) || "—"}</td>
                  <td className="px-3 py-2.5 text-muted">{r.medio}</td>
                  <td className="px-3 py-2.5 font-semibold">{r.cliente}</td>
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

/**
 * Con Google conectado: crea la reunión de Meet (Dirección organiza, Edgar invitado,
 * transcripción automática). Sin Google: abre Google Calendar con los datos llenos.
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
  const [estado, setEstado] = useState<"" | "creando">("");
  const [msg, setMsg] = useState("");

  if (l.meet) {
    const texto = `Hola ${r.cliente.split(" ")[0]}, te comparto la liga de nuestra videollamada${
      fechaBonita(l.videollamada) ? ` del ${fechaBonita(l.videollamada)}` : ""
    }: ${l.meet}`;
    return (
      <div className="grid w-[170px] gap-1 text-[12.5px]">
        <span className="font-bold text-ok">✓ Meet agendado</span>
        <a href={l.meet} target="_blank" rel="noopener" className="font-semibold text-ink underline-offset-2 hover:underline">
          Abrir Meet
        </a>
        {r.celular && (
          <a href={`${waUrl(r.celular)}?text=${encodeURIComponent(texto)}`} target="_blank" rel="noopener" className="font-semibold text-ok underline-offset-2 hover:underline">
            Mandar liga al cliente
          </a>
        )}
        {l.meetEvento && (
          <a href={l.meetEvento} target="_blank" rel="noopener" className="text-muted underline-offset-2 hover:underline">
            Ver en calendario
          </a>
        )}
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

  const crear = async () => {
    if (!l.videollamada) {
      setMsg("Primero pon fecha y hora en Videollamada.");
      return;
    }
    setEstado("creando");
    setMsg("");
    try {
      const p = precioDe(l.producto, l.nivelWeb);
      const res = await fetch("/api/santiago/reunion", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-codigo": codigo },
        body: JSON.stringify({
          inicio: l.videollamada,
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
      guardar({ meet: d.meet, meetEvento: d.evento ?? "" });
      if (d.aviso) setMsg(d.aviso);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "No se pudo crear la reunión.");
    } finally {
      setEstado("");
    }
  };

  return (
    <div className="grid w-[170px] gap-1">
      <button type="button" onClick={crear} disabled={estado === "creando"} className={BOTON}>
        {estado === "creando" ? "Creando Meet…" : "Agendar Meet"}
      </button>
      {msg && <span className="text-[12px] font-semibold text-warn">{msg}</span>}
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
