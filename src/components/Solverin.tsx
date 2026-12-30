"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { guidePath, guideReply, guideWelcome, offerName, type GuideAnswer, type GuideChoice } from "@/data/solverin";
import { SolverinWalk } from "./SolverinWalk";
import "./solverin.css";

type Message = { role: "guide"; answer: GuideAnswer } | { role: "visitor"; text: string };

export function SolverinAvatar({ className = "" }: { className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/world/solverin-v2.svg" alt="" aria-hidden="true" className={"solverin-avatar "+className} width={180} height={188}/>;
}

/** The hero invitation opens the actual in-page guided walk. */
export function SolverinInvite({social=false}:{social?:boolean}){
  return <button type="button" className="solverin-invite" onClick={()=>window.dispatchEvent(new Event("solverin:tour-start"))}>
    <SolverinAvatar/><span><strong>¡Hola, soy Solverín!</strong><small>{social?"Acompáñame por Demo World.":"Conoce las soluciones conmigo."}</small></span><span className="solverin-invite-arrow" aria-hidden="true">↗</span>
  </button>;
}

/** Chat is optional. The mascot welcomes and accompanies visitors freely on the page. */
export function Solverin({social=false}:{social?:boolean}){
  const context=guidePath(usePathname());
  const [open,setOpen]=useState(false);
  const [messages,setMessages]=useState<Message[]>([]);
  const [text,setText]=useState("");
  const [offer,setOffer]=useState<string|undefined>();
  const [playing,setPlaying]=useState(false);
  const [audioError,setAudioError]=useState(false);
  const audio=useRef<HTMLAudioElement>(null);
  const close=useRef<HTMLButtonElement>(null);
  const log=useRef<HTMLDivElement>(null);

  useEffect(()=>{
    if(!context){setOpen(false);return;}
    const initial=guideWelcome(context);
    setMessages([{role:"guide",answer:initial}]);setOffer(initial.offer);setText("");setPlaying(false);setAudioError(false);setOpen(false);
  },[context]);
  useEffect(()=>{
    const onOpen=()=>{if(context)setOpen(true);};
    const pause=()=>{audio.current?.pause();setPlaying(false);};
    window.addEventListener("solverin:open",onOpen);window.addEventListener("solverin:pause",pause);
    return()=>{window.removeEventListener("solverin:open",onOpen);window.removeEventListener("solverin:pause",pause);};
  },[context]);
  useEffect(()=>{
    if(!open){audio.current?.pause();setPlaying(false);return;}
    close.current?.focus({preventScroll:true});
    const esc=(e:KeyboardEvent)=>{if(e.key==="Escape")setOpen(false);};
    window.addEventListener("keydown",esc);return()=>window.removeEventListener("keydown",esc);
  },[open]);
  useEffect(()=>{if(open&&log.current)log.current.scrollTop=log.current.scrollHeight;},[open,messages]);
  if(!context)return null;
  function dismiss(){audio.current?.pause();setOpen(false);}
  function walk(){dismiss();window.dispatchEvent(new Event("solverin:tour-start"));}
  function submit(q:string){
    const cleaned=q.trim().slice(0,500);if(!cleaned||!context)return;
    const answer=guideReply(cleaned,context,offer);setMessages(old=>[...old,{role:"visitor",text:cleaned},{role:"guide",answer}]);
    if(answer.offer)setOffer(answer.offer);setText("");
  }
  function send(e:FormEvent<HTMLFormElement>){e.preventDefault();submit(text);}
  function choice(c:GuideChoice,key:string){
    if(c.ask)return <button type="button" className="solverin-chip" key={key} onClick={()=>submit(c.ask!)}>{c.label}</button>;
    if(c.external&&c.href)return <a className="solverin-chip solverin-external" key={key} href={c.href} target="_blank" rel="noopener noreferrer">{c.label}</a>;
    if(c.href)return <Link key={key} className="solverin-chip solverin-link" href={c.href} onClick={dismiss}>{c.label}</Link>;return null;
  }
  async function toggleVoice(){const p=audio.current;if(!p)return;if(!p.paused){p.pause();return;}setAudioError(false);try{p.currentTime=0;await p.play();}catch{setAudioError(true);setPlaying(false);}}

  return <>
    <SolverinWalk professional={!social} context={context} chatOpen={open} onChat={()=>setOpen(true)}/>
    {open&&<div className="solverin-root sv-chat-only">
      <section id="solverin-panel" className="solverin-panel" role="region" aria-label="Guía interactiva Solverín">
        <header className="solverin-head">
          <SolverinAvatar/><div className="solverin-heading"><div className="solverin-status"><i/> ASESOR DE SOLUCIONES</div><h2>Solverín<span>.</span></h2><p>{context==="home"?"Tu aliado para avanzar":offerName(context)}</p></div>
          <button type="button" ref={close} className="solverin-close" onClick={dismiss} aria-label="Cerrar guía">×</button>
        </header>
        <div className="solverin-toolbar">
          <nav className="solverin-tabs" aria-label="Modo de la guía">
            <button type="button" aria-pressed="true">Pregúntame</button><button type="button" onClick={walk}>Recorrido guiado ↗</button>
          </nav>
          <button type="button" className="solverin-voice" onClick={toggleVoice} aria-pressed={playing} aria-label={playing?"Pausar la voz de Solverín":"Escuchar a Solverín"}>{playing?"■ Pausar":"♫ Escuchar"}</button>
          <audio ref={audio} src={context==="home"?"/world/solverin-welcome.mp3":`/world/solverin-${context}.mp3`} preload="none" onPlay={()=>setPlaying(true)} onPause={()=>setPlaying(false)} onEnded={()=>setPlaying(false)} onError={()=>{setAudioError(true);setPlaying(false);}}/>
        </div>
        {audioError&&<p className="solverin-audio-error" role="status">No se pudo reproducir el audio. Puedes seguir usando la guía escrita.</p>}
        <div ref={log} className="solverin-log" role="log" aria-live="polite" aria-label="Conversación con Solverín">
          {messages.map((m,i)=>m.role==="visitor"?<div className="solverin-message solverin-visitor" key={i}><span>Tú</span><p>{m.text}</p></div>:<div className="solverin-message solverin-guide" key={i}><span><i/> Solverín</span><p>{m.answer.text}</p>{m.answer.choices?.length?<div className="solverin-choices">{m.answer.choices.map((c,j)=>choice(c,i+"-"+j))}</div>:null}</div>)}
        </div>
        <div className="solverin-quick" aria-label="Preguntas sugeridas"><button type="button" onClick={walk}>✧ Guíame</button><button type="button" onClick={()=>submit("¿Cuánto cuesta?")}>Precios</button><button type="button" onClick={()=>submit("Ver todas las soluciones")}>Soluciones</button></div>
        <form className="solverin-compose" onSubmit={send}><input value={text} maxLength={500} onChange={e=>setText(e.target.value)} placeholder="Cuéntame qué necesitas..." aria-label="Pregunta para Solverín" autoComplete="off"/><button type="submit" disabled={!text.trim()} aria-label="Enviar pregunta"><span aria-hidden="true">↑</span></button></form>
        <footer className="solverin-footer">Guía con respuestas del catálogo · Tu conversación no se guarda ni se envía.</footer>
      </section>
    </div>}
  </>;
}
