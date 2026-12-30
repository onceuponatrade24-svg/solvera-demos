import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { Footer } from "@/components/Footer";
import { StoryButton } from "@/components/WorldStory";
import { Solverin, SolverinInvite } from "@/components/Solverin";
import { MISSIONS } from "@/data/world";
import { PAGINAS_WEB, SOLUCIONES } from "@/data/soluciones";
import { MENSAJE_DIAGNOSTICO, MENSAJE_GENERAL, waLink } from "@/lib/whatsapp";

export const metadata: Metadata = {
  title: "Demo World · Solvera Labs",
  description: "Explora siete historias animadas y prueba en vivo nuestras soluciones digitales para tu negocio.",
  openGraph: { title: "Demo World · Solvera Labs", description: "Tu negocio en modo siguiente nivel. Historias animadas y demos interactivos.", images: ["https://solvera-demos-one.vercel.app/world/hero.webp"], locale: "es_MX", type: "website" },
};

export default function Inicio() {
  return (
    <div className="world">
      <div className="world-hero-wrap">
        <div className="world-shell">
          <header className="world-header">
            <Link href="/experiencia" className="world-logo" aria-label="Solvera Labs, inicio">
              <Image src="/brand/symbol.png" alt="" width={34} height={34} priority />
              <Image src="/world/wordmark-light.png" alt="Solvera Labs" width={175} height={26} priority />
            </Link>
            <nav aria-label="Navegación principal"><a href="#misiones">Misiones</a><Link href="/">Catálogo profesional</Link></nav>
            <a className="world-cta world-contact" href={waLink(MENSAJE_GENERAL)} target="_blank" rel="noopener">Hablemos <span aria-hidden="true">↗</span></a>
          </header>
          <section className="world-hero">
            <div className="world-hero-copy">
              <div className="world-kicker"><span className="world-dot"/> SOLVERA LABS <span className="world-sep">/</span> DEMO WORLD</div>
              <h1>Tu negocio.<br/> <em>En modo</em><br/><span className="gradtxt">siguiente nivel.</span></h1>
              <p>¿Mensajes sin responder, citas cruzadas o tareas que nadie termina? Entra a nuestro mundo, mira cómo lo resolvemos y <strong>pruébalo tú mismo.</strong></p>
              <div className="world-hero-actions">
                <a className="world-cta" href="#misiones">Explorar las misiones <span aria-hidden="true">↓</span></a>
                <a className="world-secondary" href={waLink(MENSAJE_DIAGNOSTICO)} target="_blank" rel="noopener">Diagnóstico gratis ↗</a>
              </div>
              <div className="world-traits"><span>07 soluciones</span><span>Historias narradas</span><span>Demos en vivo</span></div>
              <div className="world-hero-guide"><SolverinInvite social /></div>
            </div>
            <div className="world-hero-visual">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/world/hero.webp" alt="Personajes originales de bloques explorando un mundo de negocios y automatización" fetchPriority="high"/>
              <div className="world-visual-top"><span>● MUNDO 01</span><span>EXPLORA / PRUEBA</span></div>
              <div className="world-visual-bottom"><span className="world-hud-icon">✦</span><div><b>Tu próxima misión</b><small>Convierte el caos en control</small></div><a href="#misiones" aria-label="Ir a misiones">↘</a></div>
            </div>
          </section>
        </div>
      </div>

      <main className="world-shell world-main" id="misiones">
        <div className="world-section-head">
          <div><div className="world-kicker">SELECCIONA TU MISIÓN</div><h2>¿Qué quieres <span className="gradtxt">resolver hoy?</span></h2></div>
          <p>Historias cortas, problemas reales, soluciones que puedes tocar. Elige una y experimenta con datos de ejemplo.</p>
        </div>
        <div className="world-categories">
          <a href="#ventas">01 — Ventas y clientes</a><a href="#operacion">02 — Equipos y operación</a>
        </div>
        {["Ventas y clientes","Equipos y operación"].map((category,index)=><section key={category} id={index===0?"ventas":"operacion"} className="world-group">
          <div className="world-group-head"><span>0{index+1}</span><h3>{category}</h3><span className="world-line"/></div>
          <div className="world-grid">{MISSIONS.filter(m=>m.category===category).map(m=>{
            const s=SOLUCIONES.find(x=>x.id===m.id);
            const title=s?.nombre ?? PAGINAS_WEB.nombre;
            const price=s?.precio ?? PAGINAS_WEB.precio;
            return <article key={m.id} className="world-card">
              <div className="world-card-art">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={m.poster} alt={`Escena de ${title}`} loading="lazy"/>
              </div>
              <div className="world-card-text">
                <div className="world-card-hook">{m.hook}</div>
                <h4>{title}</h4>
                <p>{m.outcome}</p>
                <div className="world-card-price"><b>{price}</b><span>EP. {m.number} · 15 s · 🔊</span></div>
                <div className="world-card-foot"><StoryButton mission={m} title={title} social/><Link href={m.route} className="world-demo-link">Probar demo ↗</Link></div>
              </div>
            </article>;
          })}</div>
        </section>)}
        <section className="world-bottom">
          <div><div className="world-kicker"><span className="world-dot"/> SIGUIENTE NIVEL</div><h2>¿No sabes por dónde empezar?</h2><p>Diagnóstico gratuito de 30 minutos. Revisamos tu operación y elegimos contigo lo que vale la pena automatizar primero.</p></div>
          <a className="world-cta" href={waLink(MENSAJE_DIAGNOSTICO)} target="_blank" rel="noopener">Agendar mi diagnóstico ↗</a>
        </section>
      </main>
      <div className="world-footer"><Footer /></div>
      <Solverin social />
    </div>
  );
}
