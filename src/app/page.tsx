import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { Footer } from "@/components/Footer";
import { StoryButton } from "@/components/WorldStory";
import { Solverin, SolverinInvite } from "@/components/Solverin";
import { PROFESSIONAL_STORIES } from "@/data/world";
import { PAGINAS_WEB, SOLUCIONES } from "@/data/soluciones";
import { MENSAJE_DIAGNOSTICO, MENSAJE_GENERAL, waLink } from "@/lib/whatsapp";
import "./professional.css";

export const metadata: Metadata = {
  title: "Soluciones digitales interactivas · Solvera Labs",
  description: "Explora nuestras soluciones para ventas, atención al cliente y operaciones. Prueba demostraciones reales antes de decidir.",
  openGraph: { title: "Soluciones digitales · Solvera Labs", description: "Conoce cómo la tecnología puede simplificar tu operación. Explora siete soluciones y solicita un diagnóstico.", images: ["/world/pro/hero.webp"], locale: "es_MX", type: "website" },
};

export default function Inicio() {
  return (
    <div className="world professional-world">
      <div className="world-hero-wrap">
        <div className="world-shell">
          <header className="world-header">
            <Link href="/" className="world-logo" aria-label="Solvera Labs, inicio">
              <Image src="/brand/symbol.png" alt="" width={36} height={36} priority />
              <Image src="/world/wordmark-light.png" alt="Solvera Labs" width={175} height={26} priority />
            </Link>
            <nav aria-label="Navegación principal"><a href="#soluciones">Soluciones</a><Link href="/paginas-web">Portafolio</Link></nav>
            <a className="world-cta world-contact" href={waLink(MENSAJE_GENERAL)} target="_blank" rel="noopener">Hablemos ↗</a>
          </header>
          <section className="world-hero">
            <div className="world-hero-copy">
              <div className="world-kicker"><span className="world-dot"/> TECNOLOGÍA QUE TRABAJA CONTIGO</div>
              <h1>Imagina lo que tu negocio podría <span className="gradtxt">hacer mejor.</span></h1>
              <p>Menos tareas repetitivas, mejor atención y una operación conectada. Conoce nuestras soluciones con demostraciones interactivas y visualiza cómo funcionarían en tu empresa.</p>
              <div className="world-hero-actions">
                <a className="world-cta" href="#soluciones">Explorar soluciones ↓</a>
                <a className="world-secondary" href={waLink(MENSAJE_DIAGNOSTICO)} target="_blank" rel="noopener">Diagnóstico gratuito ↗</a>
              </div>
              <div className="world-traits"><span>7 soluciones digitales</span><span>Demostraciones interactivas</span><span>Sin compromiso</span></div>
              <div className="world-hero-guide"><SolverinInvite/></div>
            </div>
            <div className="professional-hero-media">
              <Image src="/world/pro/hero.webp" alt="Dos profesionales presentan una plataforma ilustrativa de atención, citas y operaciones conectadas" width={1060} height={760} priority />
              <div className="professional-hero-label"><span>●</span> TECNOLOGÍA A LA MEDIDA <span>01 — 07</span></div>
            </div>
          </section>
        </div>
      </div>
      <main className="world-shell world-main" id="soluciones">
        <div className="world-section-head">
          <div><div className="world-kicker">CATÁLOGO DE SOLUCIONES</div><h2>¿Qué quieres <span className="gradtxt">mejorar hoy?</span></h2></div>
          <p>Descubre cada solución: un caso de uso, una explicación breve y una demostración que puedes explorar por tu cuenta.</p>
        </div>
        <div className="world-categories">
          <a href="#ventas">Ventas y clientes</a><a href="#operacion">Equipos y operación</a>
        </div>
        {["Ventas y clientes","Equipos y operación"].map((category,index)=><section key={category} id={index===0?"ventas":"operacion"} className="world-group">
          <div className="world-group-head"><h3>{category}</h3><span className="world-line"/></div>
          <div className="world-grid">{PROFESSIONAL_STORIES.filter(m=>m.category===category).map(m=>{
            const s=SOLUCIONES.find(x=>x.id===m.id);
            const title=s?.nombre ?? PAGINAS_WEB.nombre;
            const price=s?.precio ?? PAGINAS_WEB.precio;
            return <article key={m.id} className="world-card">
              <div className="world-card-art">
                <Image src={`/world/pro/${m.id}-card.webp`} alt={`Ilustración de la solución: ${title}`} width={492} height={334} loading="lazy"/>
                <span className="professional-card-tag">CASO DE USO</span>
              </div>
              <div className="world-card-text">
                <div className="world-card-hook">{m.hook}</div>
                <h4>{title}</h4>
                <p>{m.outcome}</p>
                <div className="world-card-price"><b>{price}</b><small>{price.includes("$")?"MXN · antes de IVA":"Cotización personalizada"}</small></div>
                <div className="world-card-foot"><Link href={m.route} className="world-demo-link">Probar demo ↗</Link><StoryButton mission={m} title={title}/></div>
              </div>
            </article>;
          })}</div>
        </section>)}
        <section className="professional-process">
          <div><div className="world-kicker">DE LA IDEA A LA IMPLEMENTACIÓN</div><h2>Construimos contigo.</h2></div>
          <div className="professional-process-grid">
            {[["01","Entender","Revisamos tu operación y detectamos dónde la tecnología puede aportar valor."],["02","Demostrar","Prueba una solución con datos de ejemplo y visualiza el flujo."],["03","Adaptar","Definimos alcance, tiempos y personalización según tu negocio."]].map(([n,h,p])=><article key={n}><span>{n}</span><h3>{h}</h3><p>{p}</p></article>)}
          </div>
        </section>
        <section className="world-bottom">
          <div><div className="world-kicker"><span className="world-dot"/> HABLEMOS DE TU NEGOCIO</div><h2>¿No sabes por dónde empezar?</h2><p>En un diagnóstico gratuito de 30 minutos, revisamos tu operación y definimos contigo qué vale la pena automatizar primero.</p></div>
          <a className="world-cta" href={waLink(MENSAJE_DIAGNOSTICO)} target="_blank" rel="noopener">Solicitar diagnóstico ↗</a>
        </section>
      </main>
      <div className="world-footer"><Footer /></div>
      <Solverin />
    </div>
  );
}
