"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import type { Mission } from "@/data/world";

export function StoryButton({ mission, title, className = "", social = false }: { mission: Mission; title: string; className?: string; social?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const open = () => {
    window.dispatchEvent(new Event("solverin:pause"));
    setError(false);
    setLoaded(true);
    dialog.current?.showModal();
    const player = video.current;
    if (player) {
      // Starting audio directly from the visitor's click respects media autoplay policies.
      if (player.getAttribute("src") !== mission.video) player.setAttribute("src", mission.video);
      void player.play().catch(() => { /* native controls remain available */ });
    }
  };
  const close = () => {
    video.current?.pause();
    dialog.current?.close();
  };
  return <>
    <button type="button" className={className || "world-story-btn"} onClick={open} aria-label={`Ver ${social ? "historia" : "explicación"}: ${title}`}>
      <span aria-hidden="true" className="world-play-small">▶</span> {social?"Ver historia":"Ver explicación"}
    </button>
    <dialog ref={dialog} className="world-dialog" aria-labelledby={`story-title-${mission.id}`} onClose={() => {
      const player = video.current;
      player?.pause();
      if (player && player.readyState > 0) player.currentTime = 0;
      setLoaded(false);
    }} onClick={e => { if (e.target === dialog.current) close(); }}>
      <div className="world-dialog-inner">
        <div className="world-dialog-top"><span>{social?"HISTORIA":"CASO DE USO"} {mission.number}</span><button type="button" onClick={close} autoFocus aria-label="Cerrar historia">×</button></div>
        <h2 id={`story-title-${mission.id}`}>{title}</h2>
        <div className="world-voice-label"><span aria-hidden="true">◖))</span> Narración en español · subtítulos disponibles</div>
        <video ref={video} poster={mission.poster} controls playsInline preload="none" hidden={error} onError={() => setError(true)} aria-label={`Historia animada y narrada de ${title}`}>
          {loaded && <track kind="captions" src={mission.captions} srcLang="es" label="Español (México)" />}
        </video>
        {error && <div className="world-video-error">El video no se pudo cargar. Puedes leer los pasos y probar el demo.</div>}
        <p>{mission.outcome}</p>
        <Link href={mission.route} className="world-cta" onClick={close}>Probar demo interactivo <span aria-hidden="true">↗</span></Link>
      </div>
    </dialog>
  </>;
}

export function StoryFeature({ mission, title }: { mission: Mission; title: string }) {
  return <section className="world-feature" aria-labelledby={`feature-${mission.id}`}>
    <div className="world-feature-art">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/world/pro/${mission.id}-card.webp`} alt={`Ilustración de la solución: ${title}`} loading="lazy" />
      <span className="world-feature-tag">SOLUCIÓN · {mission.number}</span>
    </div>
    <div className="world-feature-copy">
      <span className="world-kicker">CASO DE USO · {mission.category}</span>
      <h2 id={`feature-${mission.id}`}>{mission.hook}</h2>
      <p>{mission.situation} <strong>{mission.outcome}</strong></p>
      <ol>{mission.beats.map((beat,i)=><li key={beat}><span>0{i+1}</span>{beat}</li>)}</ol>
      <div className="world-feature-actions">
        <StoryButton mission={mission} title={title}/>
        <a className="world-cta" href="#demo-interactivo">Pruébalo tú mismo ↓</a>
      </div>
    </div>
  </section>;
}
