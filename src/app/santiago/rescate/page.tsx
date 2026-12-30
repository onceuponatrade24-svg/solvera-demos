"use client";

import { useEffect, useRef, useState } from "react";

type Backup = {
  formato: "santiago-rescate-local-v1";
  origen: string;
  capturado: string;
  llamadas: Record<string, unknown> | null;
  pendientes: string[] | null;
  bruto?: { llamadas?: string; pendientes?: string };
};

// Only the two known follow-up storage items. Never read the access code, client list, cookies, or other keys.
function capturar(): Backup {
  const raw = localStorage.getItem("santiago-llamadas-v1");
  const pending = localStorage.getItem("santiago-sin-subir-v1");
  const bruto: NonNullable<Backup["bruto"]> = {};
  let llamadas: Backup["llamadas"] = null;
  let pendientes: Backup["pendientes"] = null;
  if (raw !== null) {
    try {
      const v = JSON.parse(raw);
      if (!v || typeof v !== "object" || Array.isArray(v)) throw new Error("Formato");
      llamadas = v;
    } catch { bruto.llamadas = raw; }
  }
  if (pending !== null) {
    try {
      const v = JSON.parse(pending);
      if (!Array.isArray(v) || !v.every(x => typeof x === "string")) throw new Error("Formato");
      pendientes = v;
    } catch { bruto.pendientes = pending; }
  }
  return {
    formato: "santiago-rescate-local-v1", origen: location.origin, capturado: new Date().toISOString(),
    llamadas, pendientes, ...(Object.keys(bruto).length ? { bruto } : {}),
  };
}
function guardar(backup: Backup) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url; a.download = "santiago-rescate-local-" + new Date().toISOString().slice(0,10) + ".json";
  document.body.appendChild(a); a.click(); a.remove(); window.setTimeout(() => URL.revokeObjectURL(url), 15000);
}

// This bookmarklet may only run on the Solvera demos Vercel origin. It exports locally and never uploads.
const BOOKMARKLET = 'javascript:(()=>{if(location.protocol!=="https:"||!/^solvera-demos[a-z0-9-]*[.]vercel[.]app$/i.test(location.hostname)){alert("Abre primero el tablero anterior de Solvera Labs.");return;}try{const raw=localStorage.getItem("santiago-llamadas-v1"),p=localStorage.getItem("santiago-sin-subir-v1");if(raw===null&&p===null){alert("No se encontró copia local en este origen. No borres datos del navegador.");return;}let llamadas=null,pendientes=null,bruto={};if(raw!==null){try{const v=JSON.parse(raw);if(!v||typeof v!=="object"||Array.isArray(v))throw 0;llamadas=v;}catch{bruto.llamadas=raw;}}if(p!==null){try{const v=JSON.parse(p);if(!Array.isArray(v)||!v.every(x=>typeof x==="string"))throw 0;pendientes=v;}catch{bruto.pendientes=p;}}const d={formato:"santiago-rescate-local-v1",origen:location.origin,capturado:new Date().toISOString(),llamadas,pendientes,...(Object.keys(bruto).length?{bruto}:{})};const url=URL.createObjectURL(new Blob([JSON.stringify(d,null,2)],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download="santiago-rescate-local-"+new Date().toISOString().slice(0,10)+".json";document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),15000);alert("Se solicitó la descarga de la copia local: "+Object.keys(llamadas||{}).length+" registros. Compártela solo con Dirección.");}catch{alert("No pude leer la copia local. No borres ni reinstales el navegador.");}})()';

export default function RescateSantiago() {
  const [backup, setBackup] = useState<Backup | null>(null);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [copiado,setCopiado] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  function revisar() {
    try { setBackup(capturar()); setError(""); }
    catch { setError("El navegador no permite leer la copia local. Conserva el historial y los datos del sitio."); }
  }
  useEffect(() => { revisar(); }, []);
  const total = backup?.llamadas ? Object.keys(backup.llamadas).length : 0;
  const pendientes = backup?.pendientes?.length ?? 0;
  const tieneDatos = Boolean(total || pendientes || backup?.bruto);
  const download = () => {
    try {
      const copia = capturar();
      if (!Object.keys(copia.llamadas ?? {}).length && !copia.pendientes?.length && !copia.bruto) {
        setStatus("No se encontraron anotaciones locales para descargar."); setBackup(copia); return;
      }
      guardar(copia); setStatus("Se solicitó la descarga. Envía el archivo únicamente a Dirección.");
    } catch { setStatus("No fue posible descargar la copia. No borres datos del navegador."); }
  };
  const copiar = async () => {
    try { await navigator.clipboard.writeText(BOOKMARKLET); setCopiado(true); }
    catch { field.current?.focus(); field.current?.select(); setCopiado(false); }
  };
  return (
    <main className="mx-auto max-w-3xl px-5 py-10">
      <section className="rounded-3xl border border-line bg-white p-6 sm:p-9">
        <p className="label text-solar">Rescate de seguimiento · solo lectura</p>
        <h1 className="mt-2 text-3xl font-extrabold leading-tight">Recuperar copia local</h1>
        <p className="mt-3 text-muted">Abre esta página en el mismo celular y navegador que usabas para registrar seguimientos. No borres el historial ni los datos del sitio.</p>
        <p className="mt-3 rounded-2xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">Esta herramienta no modifica registros ni los sube a la nube. La descarga se guarda únicamente en tu dispositivo.</p>
        <div className="mt-6 grid grid-cols-2 gap-3">
          <div className="rounded-2xl border border-line p-4"><div className="text-3xl font-black">{backup ? total : "…"}</div><div className="text-sm text-muted">Anotaciones locales</div></div>
          <div className="rounded-2xl border border-line p-4"><div className="text-3xl font-black">{backup ? pendientes : "…"}</div><div className="text-sm text-muted">Pendientes de subir</div></div>
        </div>
        {backup?.bruto && <p className="mt-4 text-sm text-warn">Hay datos con formato no reconocido. Descarga la copia para que Dirección los revise.</p>}
        {error && <p role="alert" className="mt-4 text-sm text-bad">{error}</p>}
        {backup && !tieneDatos && <p className="mt-4 text-sm font-semibold">No aparece una copia en esta dirección. Es posible que siga guardada bajo la dirección anterior: no borres datos.</p>}
        <div className="mt-5 flex flex-wrap gap-3">
          <button type="button" className="btn btn-pri" disabled={!tieneDatos} onClick={download}>Descargar copia local (.json)</button>
          <button type="button" className="btn" onClick={revisar}>Volver a revisar</button>
        </div>
        {status && <p role="status" className="mt-3 text-sm text-muted">{status}</p>}
        <p className="mt-4 text-xs text-muted">Solo se copian seguimientos y la lista de cambios pendientes. No se incluye el código de acceso ni la lista de clientes. Comparte el archivo únicamente con Dirección.</p>
      </section>
      <section className="mt-5 rounded-3xl border border-line bg-white p-6 sm:p-9">
        <h2 className="text-xl font-extrabold">Si usabas la dirección anterior</h2>
        <p className="mt-2 text-sm text-muted">Si el tablero anterior sigue abierto, no lo cierres ni lo recargues. Puedes intentar exportar su copia local con un marcador. Funciona solo si el navegador conserva el sitio y permite ejecutar el marcador.</p>
        <ol className="mt-4 list-decimal space-y-3 pl-5 text-sm">
          <li>En este navegador, copia el código de rescate. No lo pegues como una búsqueda.</li>
          <li>Crea un marcador/favorito cualquiera, edita su nombre a <strong>Rescate Santiago</strong>, y reemplaza su dirección web por el código copiado.</li>
          <li>Vuelve a la pestaña anterior de Solvera, sin abrir de nuevo el tablero. Si se trata de Chrome en Android, escribe <strong>Rescate Santiago</strong> en la barra de direcciones y selecciona el favorito, no un resultado de búsqueda. En Safari, abre el favorito desde Marcadores mientras estás en la pestaña anterior.</li>
          <li>Si se descarga el archivo JSON, compártelo únicamente con Dirección. Si no funciona, conserva el navegador tal como está para otra vía de recuperación.</li>
        </ol>
        <button type="button" className="btn mt-5" onClick={copiar}>{copiado?"Código copiado":"Copiar código de rescate"}</button>
        <textarea ref={field} value={BOOKMARKLET} readOnly className="mt-3 h-24 w-full rounded-xl border border-line p-3 text-[11px]" aria-label="Código de rescate de lectura local" onFocus={e=>e.target.select()}/>
        <p className="mt-2 text-xs text-muted">No ejecuta peticiones de red, no modifica el almacenamiento y solo funciona en una dirección HTTPS de solvera-demos en Vercel.</p>
      </section>
    </main>
  );
}
