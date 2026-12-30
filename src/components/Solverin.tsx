"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CATALOG_IDS, GUIDE_TOURS, guidePath, guideReply, guideWelcome, offerName, offerRoute, type GuideAnswer, type GuideChoice } from "@/data/solverin";
import "./solverin.css";

type Message = { role: "guide"; answer: GuideAnswer } | { role: "visitor"; text: string };
type View = "chat" | "tour";


export function SolverinAvatar({ className = "" }: { className?: string }) {
  // Use the same original, branded vector in every context.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/world/solverin-v2.svg" alt="" aria-hidden="true" className={"solverin-avatar " + className} width={180} height={188} />;
}

/** Optional inline invitation for the homepage. The floating guide is mounted once in layout. */
export function SolverinInvite() {
  return (
    <button type="button" className="solverin-invite" onClick={() => window.dispatchEvent(new Event("solverin:open"))}>
      <SolverinAvatar />
      <span><strong>¡Hola, soy Solverín!</strong><small>Te ayudo a elegir y probar tu solución.</small></span>
      <span className="solverin-invite-arrow" aria-hidden="true">↗</span>
    </button>
  );
}

/** Guide is available only inside the public solution catalog; no storage or external data calls. */
export function Solverin() {
  const path = usePathname();
  const context = guidePath(path);
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<View>("chat");
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [offer, setOffer] = useState<string | undefined>();
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [audioError, setAudioError] = useState(false);
  const [routeSession, setRouteSession] = useState<string | null>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const textInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!context) { setOpen(false); return; }
    if (context !== routeSession) {
      audio.current?.pause();
      setPlaying(false);
      setAudioError(false);
      // On a new mission, give route-aware advice and reset the guided steps.
      const initial = guideWelcome(context);
      setMessages([{role:"guide", answer:initial}]);
      setOffer(initial.offer);
      setStep(0);
      setText("");
      setRouteSession(context);
      setView("chat");
    }
  }, [context, routeSession]);
  useEffect(() => {
    const onOpen = () => { if (context) setOpen(true); };
    window.addEventListener("solverin:open", onOpen);
    return () => window.removeEventListener("solverin:open", onOpen);
  }, [context]);
  useEffect(() => {
    const pause = () => { audio.current?.pause(); setPlaying(false); };
    window.addEventListener("solverin:pause", pause);
    return () => window.removeEventListener("solverin:pause", pause);
  }, []);
  useEffect(() => {
    if (!open) {
      audio.current?.pause();
      setPlaying(false);
      return;
    }
    close.current?.focus({preventScroll:true});
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        launcher.current?.focus({preventScroll:true});
      }
    };
    window.addEventListener("keydown",onKey);
    return () => window.removeEventListener("keydown",onKey);
  }, [open]);
  useEffect(() => {
    if(open && view==="chat" && log.current) log.current.scrollTop = log.current.scrollHeight;
  },[messages,open,view]);

  if (!context) return null;
  const currentTour = GUIDE_TOURS[context] ?? GUIDE_TOURS.home;
  const current = currentTour[step] ?? currentTour[0];
  const nextMission = context === "home" ? CATALOG_IDS[0] : CATALOG_IDS[CATALOG_IDS.indexOf(context)+1];
  function dismiss(restoreFocus = true) {
    setOpen(false);
    if (restoreFocus) launcher.current?.focus({preventScroll:true});
  }
  function submit(q: string) {
    const cleaned = q.trim().slice(0,500);
    if (!cleaned || !context) return;
    const answer=guideReply(cleaned,context,offer);
    setMessages(old=>[...old,{role:"visitor",text:cleaned},{role:"guide",answer}]);
    if (answer.offer) setOffer(answer.offer);
    setText("");
    setView("chat");
  }
  function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    submit(text);
  }
  function choice(c: GuideChoice, key: string) {
    if(c.ask) return <button type="button" className="solverin-chip" key={key} onClick={()=>submit(c.ask!)}>{c.label}</button>;
    if(c.external && c.href) return <a className="solverin-chip solverin-external" key={key} href={c.href} target="_blank" rel="noopener noreferrer">{c.label}</a>;
    if(c.href) return <Link key={key} className="solverin-chip solverin-link" href={c.href} onClick={()=>dismiss(false)}>{c.label}</Link>;
    return null;
  }
  async function toggleVoice() {
    const player=audio.current;
    if(!player)return;
    if(!player.paused){player.pause();return;}
    setAudioError(false);
    try{ player.currentTime=0; await player.play(); }
    catch{setAudioError(true);setPlaying(false);}
  }

  return (
    <div className="solverin-root">
      <button type="button" ref={launcher} className={"solverin-launch"+(open?" solverin-launch-open":"")} aria-expanded={open} aria-controls="solverin-panel" onClick={()=>open?dismiss(false):setOpen(true)}>
        <span className="solverin-launch-icon"><SolverinAvatar /><i aria-hidden="true" /></span>
        <span className="solverin-launch-copy"><strong>Solverín</strong><small>{view==="tour"?"Paso "+(step+1)+" de "+currentTour.length:"Tu guía digital"}</small></span>
        <span className="solverin-launch-symbol" aria-hidden="true">{open?"×":"↗"}</span>
      </button>
      {open && (
        <section id="solverin-panel" className="solverin-panel" role="region" aria-label="Guía interactiva Solverín">
          <header className="solverin-head">
            <SolverinAvatar />
            <div className="solverin-heading"><div className="solverin-status"><i/> GUÍA DEL DEMO WORLD</div><h2>Solverín<span>.</span></h2><p>{context==="home"?"Tu aliado para avanzar":offerName(context)}</p></div>
            <button type="button" ref={close} className="solverin-close" onClick={()=>dismiss()} aria-label="Cerrar guía">×</button>
          </header>
          <div className="solverin-toolbar">
            <nav className="solverin-tabs" aria-label="Modo de la guía">
              <button type="button" aria-pressed={view==="chat"} onClick={()=>setView("chat")}>Pregúntame</button>
              <button type="button" aria-pressed={view==="tour"} onClick={()=>setView("tour")}>Recorrido</button>
            </nav>
            <button type="button" className="solverin-voice" onClick={toggleVoice} aria-pressed={playing} title="Escuchar a Solverín explicar esta solución" aria-label={playing?"Pausar la voz de Solverín":"Escuchar a Solverín"}>{playing?"■ Pausar":"♫ Escuchar"}</button>
            <audio ref={audio} src={context==="home"?"/world/solverin-welcome.mp3":`/world/solverin-${context}.mp3`} preload="none" onPlay={()=>setPlaying(true)} onPause={()=>setPlaying(false)} onEnded={()=>setPlaying(false)} onError={()=>{setAudioError(true);setPlaying(false);}} />
          </div>
          {audioError&&<p className="solverin-audio-error" role="status">No se pudo reproducir el audio. Puedes seguir usando esta guía escrita.</p>}
          {view==="chat"?(
            <>
              <div ref={log} className="solverin-log" role="log" aria-live="polite" aria-label="Conversación con Solverín">
                {messages.map((m,i)=>m.role==="visitor"
                  ?<div className="solverin-message solverin-visitor" key={i}><span> Tú </span><p>{m.text}</p></div>
                  :<div className="solverin-message solverin-guide" key={i}><span><i/> Solverín</span><p>{m.answer.text}</p>{m.answer.choices?.length?<div className="solverin-choices">{m.answer.choices.map((c,j)=>choice(c,i+"-"+j))}</div>:null}</div>)}
              </div>
              <div className="solverin-quick" aria-label="Preguntas sugeridas">
                <button type="button" onClick={()=>{setStep(0);setView("tour");}}>✧ Guíame</button>
                <button type="button" onClick={()=>submit("¿Cuánto cuesta?")}>Precios</button>
                <button type="button" onClick={()=>submit("Ver todas las soluciones")}>Soluciones</button>
              </div>
              <form className="solverin-compose" onSubmit={send}>
                <input ref={textInput} value={text} maxLength={500} onChange={e=>setText(e.target.value)} placeholder="Cuéntame qué necesitas..." aria-label="Pregunta para Solverín" autoComplete="off" />
                <button type="submit" disabled={!text.trim()} aria-label="Enviar pregunta"><span aria-hidden="true">↑</span></button>
              </form>
            </>
          ):(
            <div className="solverin-tour" aria-live="polite">
              <div className="solverin-tour-eyebrow">MISIÓN {context==="home"?"INICIAL":context.toUpperCase()} <span>PASO {step+1}/{currentTour.length}</span></div>
              <div className="solverin-progress" aria-hidden="true">{currentTour.map((_,i)=><i key={i} className={i<=step?"complete":""}/>)}</div>
              <div className="solverin-tour-lesson"><span className="solverin-step-number">0{step+1}</span><h3>{current.title}</h3><p>{current.tip}</p></div>
              <div className="solverin-tour-actions">
                {context==="home"?<Link href="/#misiones" onClick={()=>dismiss(false)} className="solverin-action">Elegir una solución ↗</Link>:<Link href={offerRoute(context)+"#demo-interactivo"} onClick={()=>dismiss(false)} className="solverin-action">Ir al demo y probarlo ↗</Link>}
                {context!=="home" && <Link href={offerRoute(context)} onClick={()=>dismiss(false)} className="solverin-tour-secondary">Historia y detalles</Link>}
                {step===currentTour.length-1 && <Link href={nextMission?offerRoute(nextMission):"/#misiones"} onClick={()=>dismiss(false)} className="solverin-tour-secondary">{nextMission?`Siguiente misión: ${offerName(nextMission)} ↗`:"Volver al mapa de soluciones ↗"}</Link>}
              </div>
              <p className="solverin-tour-note">Tú decides qué probar; vuelve a abrirme para seguir al próximo paso.</p>
              <div className="solverin-pagination">
                <button type="button" disabled={step===0} onClick={()=>setStep(n=>Math.max(0,n-1))}>← Anterior</button>
                {step<currentTour.length-1?<button type="button" onClick={()=>setStep(n=>n+1)}>Siguiente →</button>:<button type="button" onClick={()=>{setView("chat");submit("Ver todas las soluciones");}}>Terminar ✓</button>}
              </div>
            </div>
          )}
          <footer className="solverin-footer">Guía con respuestas del catálogo · Tu conversación no se guarda ni se envía.</footer>
        </section>
      )}
    </div>
  );
}
