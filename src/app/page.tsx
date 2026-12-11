import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ChartNoAxesColumn, ScanSearch } from "lucide-react";
import { Categories } from "@/components/categories";
import { DiscoveryPreview } from "@/components/discovery-list";
import { Button } from "@/components/ui/button";
import { guard } from "@/lib/db";
import { listDiscovery } from "@/lib/discovery";

const Hero = () => (
  <section className="grid items-center gap-y-9 border-b border-line pb-8 md:grid-cols-[50%_50%] md:pb-12 lg:pt-2 lg:pb-14">
    <div>
      <p className="eyebrow max-[360px]:text-[10px]">Observatorio de subvenciones</p>
      <h1 className="mt-5 text-[clamp(2.25rem,10.2vw,4.5rem)] leading-[1.03] font-[760] tracking-[-.065em] md:text-[clamp(2.6rem,5.4vw,4.55rem)]">
        Sigue el rastro del <br />
        <span className="text-accent">dinero <span className="relative inline-block">público
          <svg className="absolute top-[95%] -left-[2%] w-[106%] fill-(--yellow)" viewBox="0 0 260 17" aria-hidden="true">
            <path d="M1 12C57 1 178-5 258 7c3 1 1 3-4 3C179 6 84 10 9 17l3-2-10 1Z" />
          </svg>
        </span>.</span>
      </h1>
      <p className="mt-7 max-w-[32rem] text-[17px] text-balance leading-[1.55] text-muted md:pr-6 lg:text-[19px]">
        Descubre quién recibe subvenciones en España, qué organismos las conceden y qué patrones se repiten.
      </p>
      <div className="mt-7 flex flex-wrap gap-3 lg:mt-8">
        <Button asChild size="lg" className="group max-[370px]:w-full max-lg:px-3 max-lg:text-sm">
          <Link href="/explorar">Explorar datos <ArrowRight size={18} className="transition-transform group-hover:translate-x-1" aria-hidden="true" /></Link>
        </Button>
        <Button asChild size="lg" variant="outline" className="bg-transparent max-[370px]:w-full max-lg:px-3 max-lg:text-sm">
          <Link href="/alertas"><ScanSearch size={19} aria-hidden="true" /> Investigaciones</Link>
        </Button>
      </div>
    </div>
    <Image
      src="/rastro/congreso.webp"
      width={1536}
      height={1024}
      sizes="(min-width: 1280px) 608px, (min-width: 768px) 48vw, 95vw"
      preload
      alt=""
      className="hero-print mx-auto w-full max-w-lg mix-blend-multiply md:max-w-none"
    />
  </section>
);

const Home = async () => {
  const data = await guard(() => listDiscovery(1, { kind: "", q: "", sort: "relevance" }));
  const leads = data && data !== "missing" ? data.rows.slice(0, 3) : [];

  return (
    <>
      <Hero />
      <section className="pt-8 lg:pt-10" aria-labelledby="datos">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h2 id="datos" className="section-title">Explora por categoría</h2>
          <Link href="/explorar/panel" className="section-link">
            <ChartNoAxesColumn size={18} strokeWidth={2.5} aria-hidden="true" /> Panel de cifras <ArrowRight size={17} aria-hidden="true" />
          </Link>
        </div>
        <Categories />
      </section>
      <section className="mt-12 border-t border-line pt-9" aria-labelledby="destacadas">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h2 id="destacadas" className="section-title">{leads.length ? "Pistas destacadas" : "Pistas para investigar"}</h2>
          <Link href={leads.length ? "/alertas" : "/alertas/detectores"} className="section-link">
            {leads.length ? "Ver todas" : "Todos los indicadores"} <ArrowRight aria-hidden="true" size={17} />
          </Link>
        </div>
        {leads.length ? (
          <ul className="grid gap-3">
            {leads.map(lead => <li key={lead.key}><DiscoveryPreview lead={lead} /></li>)}
          </ul>
        ) : (
          <ul className="divide-y divide-line">
            {[
              ["concentracion", "¿Qué entidades concentran más ayudas?"],
              ["calendario", "¿Cuándo se acumulan las concesiones?"],
              ["contratos", "¿Quién recibe ayudas y contratos del mismo organismo?"],
            ].map(([path, question], index) => (
              <li key={path}>
                <Link href={data === "missing" ? `/alertas/detectores#${path}` : `/alertas/${path}`} className="group flex items-center gap-5 py-5 font-semibold hover:text-accent sm:text-lg">
                  <span className="font-mono text-sm text-accent">0{index + 1}</span>
                  {question}
                  <ArrowRight className="ml-auto shrink-0 transition-transform group-hover:translate-x-1" size={20} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-5 text-sm leading-relaxed text-muted">
          El archivo original de Jaime Obregón recoge concesiones de enero de 2018 a marzo de 2022. Cada pista requiere verificar las fuentes.
        </p>
      </section>
    </>
  );
};

export default Home;
