"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CATALOG_IDS, offerName, offerRoute } from "@/data/solverin";
import toursRaw from "@/data/solverin-live.json";
import { SolverinSprite, type SolverinMood } from "./SolverinSprite";
import "./solverin-walk.css";

type TourStep = {title:string; selector:string; tip:string; fact:string; mood:SolverinMood; wait:boolean};
const TOURS=toursRaw as Record<string,TourStep[]>;
type Box={x:number;y:number;w:number;h:number};
type Scene={avatar:Box;bubble:Box;target:Box|null;point:"left"|"right"|"none"};
const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(n,Math.max(min,max)));
const TOUR_SESSION="solverin-next-mission";
function visibleTarget(selector:string):HTMLElement|null{
  for(const e of document.querySelectorAll<HTMLElement>(selector)){
    const rect=e.getBoundingClientRect();
    if(rect.width>0&&rect.height>0&&getComputedStyle(e).visibility!=="hidden")return e;
  }
  return null;
}
function findTarget(selector:string):HTMLElement|null {
  return visibleTarget(selector) ?? visibleTarget(".world-feature") ?? visibleTarget(".world-hero h1");
}
function sceneFor(rect:DOMRect|null):Scene {
  const w=window.innerWidth,h=window.innerHeight,mobile=w<700, av=mobile?76:116, ah=av*188/180;
  const bw=Math.min(mobile?310:310,w-24), bh=mobile?272:270;
  let ax=w-av-20,ay=h-ah-22,bx=w-bw-20,by=ay-bh-14,point:Scene["point"]="none";
  let target:Box|null=null;
  if(rect && rect.bottom>0 && rect.top<h && rect.right>0 && rect.left<w){
    const x=clamp(rect.left-5,6,w-8), y=clamp(rect.top-5,6,h-8), r=clamp(rect.right+5,8,w-6), b=clamp(rect.bottom+5,8,h-6);
    target={x,y,w:Math.max(16,r-x),h:Math.max(16,b-y)};
    const centerX=x+target.w/2, centerY=y+target.h/2;
    // Choose a side with room first. Narrow phones use a compact side mascot and bottom balloon.
    if(mobile) {
      bx=(w-bw)/2;by=h-bh-10;ax=clamp(centerX<=w/2?r+10:x-av-10,12,w-av-12);
      ay=b+ah+8<by?b+8:clamp(y-ah-10,10,by-ah-10);point=centerX<ax+av/2?"left":"right";
    } else if(r+av+18<w-12) {
      ax=r+14;ay=clamp(centerY-ah/2,14,h-ah-14);point="left";
      bx=clamp(ax+av+12,12,w-bw-12);
      if(bx<ax+av+4){bx=clamp(ax-bw+av,12,w-bw-12);by=ay+ah+12+bh<h?ay+ah+12:ay-bh-12;}
      else by=clamp(ay+ah/2-bh/2,12,h-bh-12);
    } else if(!mobile && x-av-18>12) {
      ax=x-av-14;ay=clamp(centerY-ah/2,14,h-ah-14);point="right";
      bx=clamp(ax-bw-12,12,w-bw-12);
      by=bx+bw<=ax?clamp(ay+ah/2-bh/2,12,h-bh-12):(ay+ah+12+bh<h?ay+ah+12:ay-bh-12);
    } else {
      // Prefer above or below the highlight; never place an interactive overlay over a control intentionally.
      const below=b+ah+12<h-12;
      const above=y-ah-12>12;
      ax=clamp(centerX< w/2 ? r+8 : x-av-8,12,w-av-12);
      if(!below&&!above)ax= w-av-12;
      ay=below?b+10:above?y-ah-10:clamp(y+8,12,h-ah-12);
      point=centerX < ax+av/2 ? "left" : "right";
      bx=mobile?Math.max(12,(w-bw)/2):clamp(centerX-bw/2,12,w-bw-12);
      const belowBubble=ay+ah+bh+10<h-12, aboveBubble=ay-bh-12>0;
      by=belowBubble?ay+ah+10:aboveBubble?ay-bh-10:h-bh-12;
    }
  }
  return {avatar:{x:clamp(ax,10,w-av-10),y:clamp(ay,8,h-ah-10),w:av,h:ah},
    bubble:{x:clamp(bx,10,w-bw-10),y:clamp(by,8,h-bh-9),w:bw,h:bh},target,point};
}

export function SolverinWalk({context,chatOpen,onChat}:{context:string;chatOpen:boolean;onChat:()=>void}){
  const [mode,setMode]=useState<"welcome"|"idle"|"tour"|"done">("welcome");
  const [index,setIndex]=useState(0);
  const [paused,setPaused]=useState(false);
  const [sound,setSound]=useState(false);
  const [speaking,setSpeaking]=useState(false);
  const [walk,setWalk]=useState(true);
  const [cheer,setCheer]=useState(false);
  const [scene,setScene]=useState<Scene|null>(null);
  const [tourVersion,setTourVersion]=useState(0);
  const player=useRef<HTMLAudioElement>(null);
  const targetRef=useRef<HTMLElement|null>(null);
  const walkingTimer=useRef<number|null>(null);
  const autoTimer=useRef<number|null>(null);
  const cheerTimer=useRef<number|null>(null);
  const stepStart=useRef(0);
  const enabledRef=useRef(false);
  const modeRef=useRef(mode);
  const steps=TOURS[context]??TOURS.home;
  const step=steps[index]??steps[0];
  const nextMission=context==="home"?CATALOG_IDS[0]:CATALOG_IDS[CATALOG_IDS.indexOf(context)+1];
  const voiceSource=mode==="tour" ? "/world/paseo/"+context+"-"+(index+1)+".mp3" : context==="home"?"/world/solverin-welcome.mp3":"/world/solverin-"+context+".mp3";
  modeRef.current=mode;enabledRef.current=sound;

  const stopAudio=useCallback(()=>{const p=player.current;p?.pause();setSpeaking(false);},[]);
  const playAudio=useCallback((src:string)=>{const p=player.current;if(!p)return;p.pause();if(p.getAttribute("src")!==src)p.setAttribute("src",src);try{p.currentTime=0;}catch{}void p.play().catch(()=>setSpeaking(false));},[]);
  const startTour=useCallback(()=>{stopAudio();setIndex(0);setPaused(false);setCheer(false);setMode("tour");setTourVersion(n=>n+1);},[stopAudio]);
  const retreat=useCallback(()=>{stopAudio();setMode("idle");setPaused(false);setCheer(false);},[stopAudio]);
  const advance=useCallback(()=>{
    stopAudio();setCheer(false);
    if(index>=steps.length-1){setMode("done");setPaused(false);}else setIndex(index+1);
  },[index,steps.length,stopAudio]);
  const celebrate=useCallback(()=>{
    setCheer(true);if(cheerTimer.current)window.clearTimeout(cheerTimer.current);
    cheerTimer.current=window.setTimeout(()=>setCheer(false),1500);
  },[]);

  // Greeting crosses the screen on first arrival, then settles in its corner.
  useEffect(()=>{
    setMode("welcome");setIndex(0);setPaused(false);setSound(false);stopAudio();setWalk(true);
    const base=sceneFor(null);const initial={...base,avatar:{...base.avatar,x:14}};
    setScene(initial);
    let start=window.setTimeout(()=>setScene(sceneFor(null)),160);
    let end=window.setTimeout(()=>setWalk(false),1900);
    try{
      if(sessionStorage.getItem(TOUR_SESSION)===context){sessionStorage.removeItem(TOUR_SESSION);startTour();}
    }catch{/* optional next-mission state */}
    return()=>{window.clearTimeout(start);window.clearTimeout(end);if(walkingTimer.current)window.clearTimeout(walkingTimer.current);if(cheerTimer.current)window.clearTimeout(cheerTimer.current);};
  },[context,startTour,stopAudio]);

  useEffect(()=>{
    const begin=()=>startTour();
    const pause=()=>{stopAudio();if(modeRef.current==="tour")setPaused(true);};
    window.addEventListener("solverin:tour-start",begin);window.addEventListener("solverin:pause",pause);
    return()=>{window.removeEventListener("solverin:tour-start",begin);window.removeEventListener("solverin:pause",pause);};
  },[startTour,stopAudio]);

  useEffect(()=>{
    if(chatOpen){stopAudio();if(modeRef.current==="tour")setPaused(true);}
  },[chatOpen,stopAudio]);

  // Real DOM targets, with user-initiated scrolling only during a walkthrough.
  useEffect(()=>{
    if(mode!=="tour"||chatOpen){targetRef.current=null; if(!chatOpen&&mode!=="welcome")setScene(sceneFor(null));return;}
    const t=findTarget(step.selector);targetRef.current=t;
    stepStart.current=Date.now();setWalk(true);
    const behavior=window.matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth";
    if(t&&!paused){if(window.innerWidth<700)window.scrollTo({top:Math.max(0,window.scrollY+t.getBoundingClientRect().top-80),behavior} as ScrollToOptions);else t.scrollIntoView({behavior,block:"center",inline:"nearest"} as ScrollIntoViewOptions);}
    let frame=0;
    const measure=()=>{
      frame=0;const element=targetRef.current?.isConnected&&targetRef.current.getBoundingClientRect().width>0?targetRef.current:findTarget(step.selector);
      targetRef.current=element;
      const next=sceneFor(element?.getBoundingClientRect()??null);
      setScene(old=>old&&Math.abs(old.avatar.x-next.avatar.x)<1&&Math.abs(old.avatar.y-next.avatar.y)<1&&JSON.stringify(old.target)===JSON.stringify(next.target)&&old.bubble.x===next.bubble.x&&old.bubble.y===next.bubble.y?old:next);
    };
    const update=()=>{if(!frame)frame=requestAnimationFrame(measure);};
    measure();const settle=window.setTimeout(()=>{measure();setWalk(false);},1450);
    window.addEventListener("scroll",update,{passive:true});window.addEventListener("resize",update);
    const observer=typeof ResizeObserver!=="undefined"?new ResizeObserver(update):null;
    if(t)observer?.observe(t);
    const activity=(event:Event)=>{
      const hit=event.target instanceof Element?event.target.closest("button,a,input,select,textarea,[role='tab']"):null;
      if(hit&&targetRef.current?.contains(hit)&&!(hit instanceof HTMLButtonElement&&hit.disabled)){celebrate();}
    };
    document.addEventListener("click",activity,true);document.addEventListener("change",activity,true);
    return()=>{clearTimeout(settle);if(frame)cancelAnimationFrame(frame);window.removeEventListener("scroll",update);window.removeEventListener("resize",update);observer?.disconnect();document.removeEventListener("click",activity,true);document.removeEventListener("change",activity,true);};
  },[context,mode,index,tourVersion,step.selector,chatOpen,celebrate]);

  // Responsive docking while idle; nothing scrolls or opens without a visitor action.
  useEffect(()=>{if(mode==="tour")return;const resize=()=>setScene(sceneFor(null));window.addEventListener("resize",resize);return()=>window.removeEventListener("resize",resize);},[mode]);

  // Once a visitor enables voice, each stop can speak. Auto progression only on informational stops;
  // hands-on stops wait for the visitor. No automatic clicking or submitting forms.
  useEffect(()=>{
    if(mode!=="tour"||chatOpen||paused)return;
    if(enabledRef.current)playAudio(voiceSource);
    return()=>stopAudio();
  },[mode,index,tourVersion,chatOpen,paused,voiceSource,playAudio,stopAudio]);
  useEffect(()=>{
    if(autoTimer.current){clearTimeout(autoTimer.current);autoTimer.current=null;}
    if(mode!=="tour"||paused||chatOpen||step.wait||speaking)return;
    const remaining=Math.max(2200,10500-(Date.now()-stepStart.current));
    autoTimer.current=window.setTimeout(advance,remaining);
    return()=>{if(autoTimer.current){clearTimeout(autoTimer.current);autoTimer.current=null;}};
  },[mode,index,tourVersion,step.wait,speaking,paused,chatOpen,advance]);
  useEffect(()=>{const esc=(e:KeyboardEvent)=>{if(e.key==="Escape"&&!chatOpen)retreat();};window.addEventListener("keydown",esc);return()=>window.removeEventListener("keydown",esc);},[chatOpen,retreat]);

  const toggleSound=()=>{
    if(sound){stopAudio();setSound(false);return;}
    setSound(true);setPaused(false);playAudio(voiceSource);
  };
  const togglePause=()=>{if(paused){setPaused(false);return;}setPaused(true);stopAudio();};
  const openChat=()=>{stopAudio();if(mode==="tour")setPaused(true);onChat();};
  if(chatOpen||!scene)return <audio ref={player} preload="none" onPlay={()=>setSpeaking(true)} onPause={()=>setSpeaking(false)} onEnded={()=>setSpeaking(false)} />;
  const target=scene.target;
  const ax=scene.avatar.x+scene.avatar.w/2,ay=scene.avatar.y+scene.avatar.h*.48;
  const tx=target?clamp(ax,target.x,target.x+target.w):ax,ty=target?clamp(ay,target.y,target.y+target.h):ay;
  const bubbleVisible=mode!=="idle";
  const small=mode==="welcome"||mode==="done";
  const mood:SolverinMood=cheer||mode==="done"?"celebrate":mode==="tour"?step.mood:"happy";

  return <div className="sv-live-layer" data-mode={mode} aria-label="Solverín, guía animada">
    <audio ref={player} preload="none" onPlay={()=>setSpeaking(true)} onPause={()=>setSpeaking(false)} onEnded={()=>setSpeaking(false)} onError={()=>setSpeaking(false)} />
    {mode==="tour"&&target&&<>
      <div className="sv-target" aria-hidden="true" style={{left:target.x,top:target.y,width:target.w,height:target.h}}/>
      <svg className="sv-pointer" aria-hidden="true" width="100%" height="100%">
        <path d={`M${ax},${ay} Q${(ax+tx)/2},${ay-12} ${tx},${ty}`} stroke="#ffb800" strokeWidth="2.5" strokeDasharray="5 6" fill="none"/>
        <circle cx={tx} cy={ty} r="5" fill="#ffb800" stroke="#fff1cf" strokeWidth="2"/>
      </svg>
    </>}
    <div className={"sv-roamer"+(walk?" sv-on-the-move":"")} style={{width:scene.avatar.w,height:scene.avatar.h,transform:`translate3d(${scene.avatar.x}px,${scene.avatar.y}px,0)`}}>
      <button type="button" className="sv-character-button" aria-label={mode==="idle"?"Abrir a Solverín":"Solverín: preguntar o abrir guía"} onClick={()=>mode==="idle"?setMode("welcome"):openChat()}>
        <SolverinSprite mood={mood} walking={walk} pointing={mode==="tour"?scene.point:"none"} speaking={speaking}/>
        <span className="sv-character-name">Solverín <i/></span>
      </button>
      {cheer&&<span className="sv-cheer">¡Bien!</span>}
    </div>
    {bubbleVisible&&<section className={"sv-speech"+(small?" sv-speech-small":"")} role="region" aria-label="Recorrido vivo de Solverín" style={{left:scene.bubble.x,top:small?Math.max(10,scene.avatar.y-185):scene.bubble.y,width:scene.bubble.w}}>
      <div className="sv-speech-head"><span><i/> {mode==="tour"?`MISIÓN · PASO ${index+1}/${steps.length}`:"SOLVERÍN · TU GUÍA"}</span><button type="button" aria-label="Ocultar a Solverín" onClick={retreat}>×</button></div>
      {mode==="welcome"&&<><h3>¡Hola! Soy Solverín.</h3><p>{context==="home"?"Bienvenido a Solvera Labs. ¿Listo para llevar tu negocio al siguiente nivel? Vamos a explorar.":`¡Qué gusto verte! Te acompaño a descubrir ${offerName(context).toLowerCase()}.`}</p><div className="sv-speech-actions"><button className="sv-primary" type="button" onClick={startTour}>Acompáñame ↗</button><button type="button" onClick={openChat}>Pregúntame</button><button type="button" aria-label={sound?"Silenciar guía":"Escuchar saludo"} onClick={toggleSound}>{sound?"■ Voz":"♫ Hola"}</button></div></>}
      {mode==="tour"&&<><h3 aria-live="polite">{step.title}</h3><p>{step.tip}</p><div className="sv-fact"><b>✦ Dato curioso</b><span>{step.fact}</span></div><div className="sv-progress"><span>{paused?"En pausa":step.wait?"Pruébalo a tu ritmo":"Avance automático"}</span><span>{index+1} / {steps.length}</span></div><div className="sv-speech-actions"><button type="button" disabled={index===0} onClick={()=>{stopAudio();setIndex(i=>Math.max(0,i-1));setPaused(false);}}>←</button><button className="sv-primary" type="button" onClick={()=>{setPaused(false);advance();}}>{index===steps.length-1?"Terminar ✓":"Siguiente →"}</button><button type="button" aria-pressed={paused} onClick={togglePause}>{paused?"Reanudar":"Pausar"}</button><button type="button" aria-label={sound?"Silenciar guía":"Escuchar este paso"} aria-pressed={sound} onClick={toggleSound}>{sound?"■":"♫"}</button></div></>}
      {mode==="done"&&<><h3>¡Misión completada!</h3><p>Ya conoces lo esencial. Puedes repetirla, hacerme una pregunta o explorar la siguiente solución.</p><div className="sv-speech-actions"><Link className="sv-primary" href={nextMission?offerRoute(nextMission):"/#misiones"} onClick={()=>{if(nextMission)try{sessionStorage.setItem(TOUR_SESSION,nextMission);}catch{}retreat();}}>{nextMission?"Siguiente misión ↗":"Ver mapa ↗"}</Link><button onClick={openChat}>Pregúntame</button></div></>}
    </section>}
  </div>;
}
