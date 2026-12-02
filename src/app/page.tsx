import Link from "next/link";
import { ArrowRight, BarChart3, ScanSearch } from "lucide-react";
import { DiscoveryPreview } from "@/components/discovery-list";
import { guard } from "@/lib/db";
import { listDiscovery } from "@/lib/discovery";

const Home = async () => {
  const data = await guard(() => listDiscovery(1, { kind: "", q: "", sort: "relevance" }));
  return <>
    <section className="grid gap-8 border-b border-line pb-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-center">
      <div className="max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-wider text-accent">Faro · datos públicos</p>
        <h1 className="mt-3 font-display text-3xl font-bold tracking-tight sm:text-4xl">Sigue el rastro de las ayudas públicas</h1>
        <p className="mt-4 max-w-xl text-base leading-relaxed text-muted">Descubre patrones, consulta quién recibe las ayudas y accede a las fuentes.</p>
        <Link href="/alertas" className="mt-6 inline-flex min-h-11 items-center gap-3 rounded-lg bg-accent px-5 py-3 text-sm font-semibold text-accent-ink transition-colors hover:bg-accent-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 focus-visible:ring-offset-2 focus-visible:ring-offset-paper">Explorar pistas <ArrowRight aria-hidden="true" size={18} /></Link>
      </div>
      <nav aria-label="Otras entradas a los datos" className="divide-y divide-line rounded-xl border border-line bg-elev px-5">
        {[
          { href: "/alertas/detectores", title: "Todos los indicadores", description: "Elige un tipo de alerta", icon: ScanSearch },
          { href: "/explorar/panel", title: "Explorar las cifras", description: "Importes, territorios y tendencias", icon: BarChart3 },
        ].map(({ href, title, description, icon: Icon }) => <Link key={href} href={href} className="group flex items-center gap-3 rounded-lg py-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40">
          <Icon aria-hidden="true" size={22} className="shrink-0 text-accent" />
          <div className="flex-1"><p className="text-sm font-semibold group-hover:text-accent">{title}</p><p className="mt-1 text-xs text-muted">{description}</p></div>
          <ArrowRight aria-hidden="true" size={16} className="text-muted transition-transform group-hover:translate-x-1" />
        </Link>)}
      </nav>
    </section>
    <section className="mt-8" aria-labelledby="destacadas">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div><h2 id="destacadas" className="font-display text-xl font-bold">Por dónde empezar</h2><p className="mt-1 text-sm text-muted">Tres pistas para explorar. Abre una para ver sus datos y fuentes.</p></div>
        <Link href="/alertas" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-accent hover:underline">Ver todas <ArrowRight aria-hidden="true" size={16} /></Link>
      </div>
      {data && data !== "missing" && data.rows.length ? <ul className="grid gap-3">{data.rows.slice(0, 3).map(lead => <li key={lead.key}><DiscoveryPreview lead={lead} /></li>)}</ul> : <p className="rounded-xl border border-dashed border-line-strong p-6 text-sm text-muted">Las pistas destacadas todavía no están disponibles. Puedes explorar las secciones y consultar los indicadores cuando se carguen los datos.</p>}
    </section>
    <p className="mt-6 text-xs leading-relaxed text-muted">Histórico BDNS: 2018–marzo de 2022. Una pista no es una conclusión: consulta las fechas, identidades y alcance de sus fuentes.</p>
  </>;
};
export default Home;
