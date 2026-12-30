"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CATALOG_IDS, offerName, offerRoute } from "@/data/solverin";
import toursRaw from "@/data/solverin-live.json";
import captionsRaw from "@/data/solverin-cinematic-cues.json";
import { SolverinSprite, type SolverinMood } from "./SolverinSprite";
import "./solverin-walk.css";

const Solverin3D=dynamic(()=>import("./Solverin3D").then(m=>m.Solverin3D),{
  ssr:false,loading:()=> <SolverinSprite mood="happy" walking={false} pointing="none"/>
});
type TourStep={title:string;selector:string;tip:string;fact:string;mood:SolverinMood;wait:boolean};
type Cue={start:number;end:number;text:string};
type Clip={duration:number;cues:Cue[]};
type Mode="welcome"|"idle"|"intro"|"tour"|"outro"|"done"|"hidden";
type Direction="left"|"right"|"front";
type Point={x:number;y:number};
type Highlight={x:number;y:number;w:number;h:number};
type Goal=Point&{serial:number};
type Speech={key:string;serial:number;duration:number;elapsed:number;attempted:boolean;audioOk:boolean;waiting:boolean;waitingAt:number;last:number;finished:boolean};
const TOURS=toursRaw as Record<string,TourStep[]>;
const CLIPS=captionsRaw as Record<string,Clip>;
const NEXT_KEY="solverin-cinematic-next";
const PROFESSIONAL_WELCOME_KEY="solverin-professional-welcomed";
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(n,Math.max(a,b)));

function size(){return window.innerWidth<700?120:174;}
function dock(which=0):Point{
  const w=window.innerWidth,h=window.innerHeight,s=size();
  const points=[{x:w-s-24,y:h-s*1.12-65},{x:22,y:h-s*1.12-65},{x:w-s-24,y:Math.max(80,h*.30)},{x:24,y:Math.max(85,h*.32)}];
  const p=points[which%points.length];
  return {x:clamp(p.x,8,w-s-8),y:clamp(p.y,12,h-s*1.12-48)};
}
function getTarget(selector:string):HTMLElement|null{
  for(const e of document.querySelectorAll<HTMLElement>(selector)){
    const r=e.getBoundingClientRect();if(r.width>0&&r.height>0&&getComputedStyle(e).visibility!=="hidden")return e;
  }
  return null;
}
function targetBox(e:HTMLElement|null):Highlight|null{
  if(!e||!e.isConnected)return null;const r=e.getBoundingClientRect(),w=window.innerWidth,h=window.innerHeight;
  if(r.bottom<0||r.top>h||r.right<0||r.left>w)return null;
  const x=clamp(r.left-4,6,w-8),y=clamp(r.top-4,6,h-8),right=clamp(r.right+4,8,w-6),bottom=clamp(r.bottom+4,8,h-6);
  return{x,y,w:Math.max(16,right-x),h:Math.max(16,bottom-y)};
}
function beside(r:Highlight|null):{position:Point;point:Direction}{
  if(!r)return{position:dock(0),point:"front"};
  const s=size(),w=window.innerWidth,h=window.innerHeight,right=r.x+r.w,bottom=r.y+r.h;
  let x:number,y:number,point:Direction;
  if(right+s+15<w-8){x=right+10;y=r.y+r.h/2-s*.57;point="left";}
  else if(r.x-s-15>8){x=r.x-s-10;y=r.y+r.h/2-s*.57;point="right";}
  else if(bottom+s*1.12+15<h-55){x=clamp(r.x+r.w*.72-s/2,10,w-s-10);y=bottom+9;point="front";}
  else if(r.y-s*1.12-12>12){x=clamp(r.x+r.w*.72-s/2,10,w-s-10);y=r.y-s*1.12-12;point="front";}
  else{x=w-s-12;y=h-s*1.12-68;point=r.x+r.w/2<x+s/2?"left":"right";}
  return{position:{x:clamp(x,8,w-s-8),y:clamp(y,8,h-s*1.12-52)},point};
}

export function SolverinWalk({context,chatOpen,onChat,professional=false}:{context:string;chatOpen:boolean;onChat:()=>void;professional?:boolean}){
  const router=useRouter();
  const steps=TOURS[context]??TOURS.home;
  const [mode,setMode]=useState<Mode>("welcome");
  const [index,setIndex]=useState(0);
  const [paused,setPaused]=useState(false);
  const [sound,setSound]=useState(false);
  const [full,setFull]=useState(false);
  const [speaking,setSpeaking]=useState(false);
  const [caption,setCaption]=useState("");
  const [lastCaption,setLastCaption]=useState("");
  const [walking,setWalking]=useState(false);
  const [direction,setDirection]=useState<Direction>("front");
  const [pointing,setPointing]=useState<Direction>("front");
  const [arrived,setArrived]=useState(false);
  const [cheer,setCheer]=useState(false);
  const [highlight,setHighlight]=useState<Highlight|null>(null);
  const [goal,setGoal]=useState<Goal|null>(null);
  const [ready,setReady]=useState(false);
  const [audioBlocked,setAudioBlocked]=useState(false);
  const actor=useRef<HTMLDivElement>(null);
  const audio=useRef<HTMLAudioElement>(null);
  const position=useRef<Point>({x:-200,y:0});
  const target=useRef<HTMLElement|null>(null);
  const pointed=useRef<Direction>("front");
  const serial=useRef(0);
  const speech=useRef<Speech|null>(null);
  const [speechSerial,setSpeechSerial]=useState(0);
  const paroleStarted=useRef("");
  const roamIndex=useRef(0);
  const cheerTimer=useRef<number|null>(null);
  const nextTimer=useRef<number|null>(null);
  const skipTimer=useRef<number|null>(null);
  const modeRef=useRef(mode),pausedRef=useRef(paused),soundRef=useRef(sound),openRef=useRef(chatOpen),fullRef=useRef(full),indexRef=useRef(index);
  const reduced=useRef(false);
  const directionRef=useRef<Direction>("front");
  const walkRef=useRef(false);
  modeRef.current=mode;pausedRef.current=paused;soundRef.current=sound;openRef.current=chatOpen;fullRef.current=full;indexRef.current=index;
  const step=steps[index]??steps[0];
  const nextMission=context==="home"?CATALOG_IDS[0]:CATALOG_IDS[CATALOG_IDS.indexOf(context)+1];
  const setWalkingSafe=useCallback((w:boolean)=>{if(walkRef.current!==w){walkRef.current=w;setWalking(w);}},[]);
  const setDir=useCallback((d:Direction)=>{if(directionRef.current!==d){directionRef.current=d;setDirection(d);}},[]);
  const clearTimers=useCallback(()=>{if(nextTimer.current)clearTimeout(nextTimer.current);if(skipTimer.current)clearTimeout(skipTimer.current);nextTimer.current=null;skipTimer.current=null;},[]);
  const stopSpeech=useCallback(()=>{
    audio.current?.pause();speech.current=null;setCaption("");setSpeaking(false);clearTimers();
  },[clearTimers]);
  const move=useCallback((p:Point)=>{setArrived(false);setPointing("front");setGoal({...p,serial:++serial.current});},[]);
  const beginSpeech=useCallback((key:string,useSound=soundRef.current)=>{
    const clip=CLIPS[key];if(!clip)return;
    // Until the professional narration is published, never speak legacy mission phrases.
    if(professional&&clip.cues.some(c=>/misi[oó]n/i.test(c.text)))useSound=false;
    audio.current?.pause();const stamp=++serial.current;
    speech.current={key,serial:stamp,duration:clip.duration,elapsed:0,attempted:useSound,audioOk:false,waiting:useSound,waitingAt:performance.now(),last:performance.now(),finished:false};
    setCaption("");setSpeaking(false);setAudioBlocked(false);
    if(useSound&&audio.current){
      const p=audio.current;p.src="/world/cinematico/"+key+".mp3?v=chatterbox-20261230";
      try{p.currentTime=0;}catch{}
      void p.play().then(()=>{if(speech.current?.serial===stamp){speech.current.audioOk=true;speech.current.waiting=false;}}).catch(()=>{if(speech.current?.serial===stamp){speech.current.waiting=false;setAudioBlocked(true);}});
    }
    setSpeechSerial(stamp);
  },[professional]);
  const startTour=useCallback((withVoice=true,whole=context==="home")=>{
    stopSpeech();setPaused(false);pausedRef.current=false;setIndex(0);indexRef.current=0;setSound(withVoice);soundRef.current=withVoice;setFull(whole);fullRef.current=whole;setCheer(false);setHighlight(null);setReady(true);setMode("intro");paroleStarted.current="";
    beginSpeech("intro",withVoice);
    move(dock(0));
  },[beginSpeech,context,move,stopSpeech]);
  const toIdle=useCallback(()=>{stopSpeech();setMode("idle");setPaused(false);pausedRef.current=false;setFull(false);setHighlight(null);setCheer(false);target.current=null;move(dock(0));},[move,stopSpeech,professional]);
  const enterStep=useCallback((n:number)=>{stopSpeech();setHighlight(null);setIndex(n);indexRef.current=n;setMode("tour");paroleStarted.current="";setArrived(false);},[stopSpeech]);
  const advance=useCallback(()=>{
    if(modeRef.current!=="tour"||pausedRef.current)return;
    const n=indexRef.current+1;
    if(n<steps.length)enterStep(n);
    else{stopSpeech();setHighlight(null);target.current=null;setMode("outro");setCheer(true);move(dock(0));beginSpeech("outro");}
  },[steps.length,enterStep,stopSpeech,move,beginSpeech]);

  // New route: enter from outside the viewport at a genuine walking pace.
  useEffect(()=>{
    reduced.current=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let handoff:{route:string;sound:boolean;full:boolean}|null=null;
    try{const raw=sessionStorage.getItem(NEXT_KEY);if(raw){handoff=JSON.parse(raw);sessionStorage.removeItem(NEXT_KEY);}}catch{}
    stopSpeech();setCaption("");setLastCaption("");setHighlight(null);setIndex(0);setPaused(false);setCheer(false);setReady(true);setAudioBlocked(false);paroleStarted.current="";
    const initial=dock(0);position.current={x:-size()*.28,y:initial.y};
    if(actor.current)actor.current.style.transform=`translate3d(${position.current.x}px,${position.current.y}px,0)`;
    if(handoff?.route===context){setSound(handoff.sound);soundRef.current=handoff.sound;setFull(handoff.full);fullRef.current=handoff.full;setMode("tour");setArrived(false);}
    else if(professional){
      setSound(false);soundRef.current=false;setFull(false);fullRef.current=false;
      let welcomed=false;try{welcomed=sessionStorage.getItem(PROFESSIONAL_WELCOME_KEY)==="1";sessionStorage.setItem(PROFESSIONAL_WELCOME_KEY,"1");}catch{}
      if(welcomed){position.current=initial;setMode("idle");move(initial);}
      else{setMode("welcome");paroleStarted.current="welcome";move(initial);beginSpeech("intro",false);}
    }
    else{setSound(false);soundRef.current=false;setFull(false);fullRef.current=false;setMode("welcome");paroleStarted.current="welcome";move(initial);beginSpeech("intro",false);}
    return()=>{stopSpeech();if(cheerTimer.current)clearTimeout(cheerTimer.current);};
  },[context,move,stopSpeech,beginSpeech,professional]);

  // The image doesn't chase the mouse. Velocity and heading follow the character's own planned destinations.
  useEffect(()=>{
    if(!goal||!ready||chatOpen||mode==="hidden")return;
    let raf=0,last=performance.now(),done=false;
    const tick=(now:number)=>{
      if(done)return;
      const dt=Math.min(.25,Math.max(0,(now-last)/1000));last=now;
      if(pausedRef.current||openRef.current){setWalkingSafe(false);raf=requestAnimationFrame(tick);return;}
      const node=actor.current;if(!node){raf=requestAnimationFrame(tick);return;}
      const p=position.current,dx=goal.x-p.x,dy=goal.y-p.y,dist=Math.hypot(dx,dy);
      if(dist<3||reduced.current){
        position.current={x:goal.x,y:goal.y};node.style.transform=`translate3d(${goal.x}px,${goal.y}px,0)`;setWalkingSafe(false);setDir("front");setArrived(true);done=true;return;
      }
      setWalkingSafe(true);setDir(Math.abs(dx)>8?(dx>0?"right":"left"):"front");
      // Slow into each stopping point. Feet and joints animate separately inside the 3D rig.
      const speed=Math.min(window.innerWidth<700?104:152,Math.max(42,dist*2.5));
      const d=Math.min(dist,dt*speed);
      const next={x:p.x+dx/dist*d,y:p.y+dy/dist*d};
      position.current=next;node.style.transform=`translate3d(${next.x}px,${next.y}px,0)`;
      raf=requestAnimationFrame(tick);
    };
    raf=requestAnimationFrame(tick);return()=>{done=true;cancelAnimationFrame(raf);};
  },[goal,ready,chatOpen,mode==="hidden",setDir,setWalkingSafe]);

  // Welcome captions appear without requiring sound permission. Sound starts only from an explicit gesture.
  useEffect(()=>{
    if(mode==="welcome"&&arrived&&!speech.current&&paroleStarted.current!=="welcome"){
      paroleStarted.current="welcome";beginSpeech("intro",false);
    }
  },[mode,arrived,beginSpeech]);

  // Independent wandering: on idle pages, walk along the edges, turn, stop and look at the visitor.
  useEffect(()=>{
    if(professional||mode!=="idle"||chatOpen||paused)return;
    const timer=window.setInterval(()=>{if(!pausedRef.current&&!openRef.current&&!walkRef.current){roamIndex.current++;move(dock(roamIndex.current));}},11000);
    return()=>clearInterval(timer);
  },[mode,chatOpen,paused,move,professional]);
  useEffect(()=>{
    const resize=()=>{
      if(modeRef.current==="tour"&&target.current){
        const r=targetBox(target.current);setHighlight(r);const b=beside(r);pointed.current=b.point;move(b.position);
      }else move(dock(roamIndex.current));
    };
    window.addEventListener("resize",resize);return()=>window.removeEventListener("resize",resize);
  },[move]);

  // Scroll first, then walk in three dimensions to the identified control; no automatic clicks.
  useEffect(()=>{
    if(mode!=="tour"||chatOpen)return;
    let cancelled=false;setHighlight(null);setArrived(false);paroleStarted.current="";
    const e=getTarget(step.selector);target.current=e;
    if(e&&!pausedRef.current){
      const behavior=reduced.current?"instant":"smooth";
      if(window.innerWidth<700)window.scrollTo({top:Math.max(0,window.scrollY+e.getBoundingClientRect().top-98),behavior} as ScrollToOptions);
      else e.scrollIntoView({block:"center",inline:"nearest",behavior} as ScrollIntoViewOptions);
    }
    const settle=window.setTimeout(()=>{
      if(cancelled)return;const b=beside(targetBox(target.current));pointed.current=b.point;move(b.position);
    },reduced.current?10:430);
    const onScroll=()=>{if(paroleStarted.current)setHighlight(targetBox(target.current));};
    window.addEventListener("scroll",onScroll,{passive:true});
    const interact=(ev:Event)=>{
      const hit=ev.target instanceof Element?ev.target.closest("button,a,input,select,textarea,[role='tab']"):null;
      if(hit&&target.current?.contains(hit)&&!(hit instanceof HTMLButtonElement&&hit.disabled)){
        if(!professional)setCheer(true);if(cheerTimer.current)clearTimeout(cheerTimer.current);cheerTimer.current=window.setTimeout(()=>setCheer(false),1700);
      }
    };
    document.addEventListener("click",interact,true);document.addEventListener("change",interact,true);
    return()=>{cancelled=true;clearTimeout(settle);window.removeEventListener("scroll",onScroll);document.removeEventListener("click",interact,true);document.removeEventListener("change",interact,true);};
  },[mode,index,context,step.selector,chatOpen,move,professional]);

  useEffect(()=>{
    if(mode!=="tour"||!arrived||paused||chatOpen)return;
    const key=context+"-"+(index+1);setPointing(pointed.current);setHighlight(targetBox(target.current));
    if(paroleStarted.current===key)return;
    paroleStarted.current=key;beginSpeech(key);
  },[mode,index,context,arrived,paused,chatOpen,beginSpeech]);

  const goNext=useCallback(()=>{
    if(!nextMission||pausedRef.current)return;
    try{sessionStorage.setItem(NEXT_KEY,JSON.stringify({route:nextMission,sound:soundRef.current,full:fullRef.current}));}catch{}
    stopSpeech();router.push(offerRoute(nextMission));
  },[nextMission,router,stopSpeech]);

  // Timed, short captions appear only for the corresponding spoken phrase.
  useEffect(()=>{
    const curr=speech.current;if(!curr||curr.serial!==speechSerial)return;
    let raf=0;
    const tick=(now:number)=>{
      const s=speech.current;if(!s||s.serial!==curr.serial)return;
      const dt=Math.min(.15,Math.max(0,(now-s.last)/1000));s.last=now;
      if(pausedRef.current||openRef.current){raf=requestAnimationFrame(tick);return;}
      const a=audio.current,clip=CLIPS[s.key];
      if(soundRef.current&&s.audioOk&&a&&a.readyState>=2){s.elapsed=a.currentTime;if(a.ended)s.elapsed=clip.duration;}
      else if(soundRef.current&&s.waiting&&now-s.waitingAt<5000){/* wait for the spoken phrase to actually load */}
      else{if(s.waiting){s.waiting=false;a?.pause();setAudioBlocked(true);}s.elapsed+=dt;}
      const cue=clip.cues.find(c=>s.elapsed>=c.start&&s.elapsed<c.end);
      const msg=professional?(cue?.text??"").replace(/¡Misión cumplida! /i,"").replace(/convertir tu problema en una misión/i,"entender qué necesita tu negocio").replace(/una misión/gi,"una solución").replace(/tu misión/gi,"tu solución"):cue?.text??"";setCaption(old=>old===msg?old:msg);
      if(msg)setLastCaption(old=>old===msg?old:msg);
      setSpeaking(!!msg);
      if(s.elapsed>=clip.duration+.08|| (soundRef.current&&s.audioOk&&a?.ended)){
        if(s.finished)return;s.finished=true;speech.current=null;audio.current?.pause();setCaption("");setSpeaking(false);
        const m=modeRef.current;
        if(m==="welcome")setMode("idle");
        else if(m==="intro")enterStep(0);
        else if(m==="tour"){
          // No Next clicks required. A hands-on stop gets a longer breathing room.
          const wait=steps[indexRef.current]?.wait?4200:1300;
          skipTimer.current=window.setTimeout(()=>{if(!pausedRef.current&&!openRef.current)advance();},wait);
        }else if(m==="outro"){
          setMode("done");setCheer(false);
          if(fullRef.current&&nextMission)nextTimer.current=window.setTimeout(()=>{if(!pausedRef.current&&!openRef.current)goNext();},2700);
        }
        return;
      }
      raf=requestAnimationFrame(tick);
    };
    raf=requestAnimationFrame(tick);return()=>cancelAnimationFrame(raf);
  },[speechSerial,advance,enterStep,steps,nextMission,goNext,professional]);

  const pause=useCallback(()=>{
    setPaused(true);pausedRef.current=true;audio.current?.pause();setSpeaking(false);clearTimers();
  },[clearTimers]);
  const resume=useCallback(()=>{
    setPaused(false);pausedRef.current=false;
    const s=speech.current;if(s&&soundRef.current&&audio.current&&(!professional||!CLIPS[s.key]?.cues.some(c=>/misi[oó]n/i.test(c.text)))){const p=audio.current;try{p.currentTime=s.elapsed;}catch{}void p.play().then(()=>{if(speech.current===s){s.audioOk=true;s.waiting=false;}}).catch(()=>{if(speech.current===s)s.waiting=false;setAudioBlocked(true);});}
    else if(modeRef.current==="tour"&&paroleStarted.current){skipTimer.current=window.setTimeout(advance,1200);}
    else if(modeRef.current==="done"&&fullRef.current&&nextMission){nextTimer.current=window.setTimeout(goNext,2000);}
  },[advance,goNext,nextMission,professional]);
  const toggleVoice=()=>{
    const on=!sound;setSound(on);soundRef.current=on;const s=speech.current,p=audio.current;
    if(!p)return;if(!on){p.pause();if(s){s.audioOk=false;s.waiting=false;}return;}
    if(s){if(professional&&CLIPS[s.key]?.cues.some(c=>/misi[oó]n/i.test(c.text)))return;s.waiting=true;s.waitingAt=performance.now();p.src="/world/cinematico/"+s.key+".mp3?v=chatterbox-20261230";try{p.currentTime=s.elapsed;}catch{}void p.play().then(()=>{if(speech.current===s){s.audioOk=true;s.waiting=false;}}).catch(()=>{if(speech.current===s)s.waiting=false;setAudioBlocked(true);});}
    else if(mode==="idle"||mode==="welcome"){startTour(true,context==="home");}
  };
  const openChat=()=>{if(professional&&(modeRef.current==="welcome"||modeRef.current==="idle")){stopSpeech();setMode("idle");}pause();onChat();};
  useEffect(()=>{
    const begin=()=>startTour(true,context==="home");const stop=()=>{pause();};
    window.addEventListener("solverin:tour-start",begin);window.addEventListener("solverin:pause",stop);
    return()=>{window.removeEventListener("solverin:tour-start",begin);window.removeEventListener("solverin:pause",stop);};
  },[context,startTour,pause,professional]);
  useEffect(()=>{if(chatOpen)pause();},[chatOpen,pause]);
  useEffect(()=>{const handle=(e:KeyboardEvent)=>{if(e.key==="Escape"&&!chatOpen&&modeRef.current!=="idle")toIdle();};window.addEventListener("keydown",handle);return()=>window.removeEventListener("keydown",handle);},[chatOpen,toIdle]);

  const mood:SolverinMood=!professional&&(cheer||mode==="outro"||mode==="done")?"celebrate":mode==="tour"?(professional&&step.mood==="excited"?"happy":step.mood):mode==="idle"&&roamIndex.current%2?"curious":"happy";
  const active=mode==="intro"||mode==="tour"||mode==="outro"||(mode==="done"&&full&&!!nextMission);
  const point=mode==="tour"&&arrived&&pointing!=="front"?pointing:"none";
  const actorStyle={transform:`translate3d(${position.current.x}px,${position.current.y}px,0)`};
  return <>
    <audio ref={audio} preload="none" onError={()=>{if(speech.current){speech.current.audioOk=false;speech.current.waiting=false;}setAudioBlocked(true);}}/>
    {ready&&!chatOpen&&mode!=="hidden"&&<div className="sv-cine-layer" data-mode={mode} data-professional={professional?"true":undefined} aria-label="Solverín, personaje 3D" data-step={mode==="tour"?index+1:undefined}>
      {mode==="tour"&&highlight&&arrived&&<div className="sv-cine-highlight" aria-hidden="true" style={{left:highlight.x,top:highlight.y,width:highlight.w,height:highlight.h}}/>}
      <div ref={actor} className="sv-cine-actor" style={actorStyle}>
        <button type="button" className="sv-cine-character" aria-label="Pregúntale a Solverín" onClick={openChat}>
          <Solverin3D mood={mood} walking={walking&&!paused} pointing={point} speaking={speaking&&!paused} direction={walking?direction:(point!=="none"?point:"front")}/>
        </button>
        {cheer&&!professional&&<span className="sv-cine-cheer" aria-live="polite">¡Bien!</span>}
        <span className="sv-cine-name">Solverín</span>
      </div>
      <div className={"sv-cine-caption"+(caption?" sv-caption-visible":"")} aria-live="polite"><span key={lastCaption}>{lastCaption}</span></div>
      <div className="sv-cine-controls" aria-label="Controles de la experiencia">
        {active?<><span className="sv-cine-status">{mode==="tour"?`Paso ${index+1}/${steps.length}`:mode==="done"?"Siguiente demo…":"Solverín"}</span><button type="button" title={paused?"Reanudar":"Pausar"} aria-label={paused?"Reanudar recorrido":"Pausar recorrido"} onClick={paused?resume:pause}>{paused?"▶":"Ⅱ"}</button><button type="button" title={sound?"Silenciar":"Activar voz"} aria-label={sound?"Silenciar voz":"Activar voz"} onClick={toggleVoice}>{sound?"♪":"♩"}</button><button type="button" aria-label="Terminar recorrido" title="Terminar recorrido" onClick={toIdle}>×</button></>:<><button className="sv-cine-start" type="button" onClick={()=>startTour(true,context==="home")}>▶ {context==="home"?(professional?"Recorrido guiado con voz":"Tour completo con voz"):"Explorar con voz"}</button><button type="button" aria-label="Iniciar recorrido sin voz" title="Recorrido sin voz" onClick={()=>startTour(false,context==="home")}>▶♩</button><button type="button" aria-label="Preguntar a Solverín" title="Pregúntame" onClick={openChat}>?</button><button type="button" aria-label="Ocultar a Solverín" title="Ocultar" onClick={()=>{stopSpeech();setMode("hidden");}}>×</button></>}
        {audioBlocked&&sound&&<span className="sv-cine-sound-hint">Toca ♪ para escuchar</span>}
      </div>
      {mode==="done"&&!active&&nextMission&&<button type="button" className="sv-cine-next" onClick={()=>{pausedRef.current=false;goNext();}}>Siguiente demo ↗</button>}
    </div>}
    {ready&&!chatOpen&&mode==="hidden"&&<button type="button" className="sv-cine-unhide" onClick={()=>{if(professional){setPaused(false);pausedRef.current=false;setMode("idle");move(dock(0));return;}setMode("welcome");paroleStarted.current="";move(dock(0));}}>{professional?"Mostrar a Solverín":"Solverín ↗"}</button>}
  </>;
}
