import Link from 'next/link';
import { DiscoveryCard } from '@/components/discovery-list';
import { PageIntro,SetupNeeded } from '@/components/setup-needed';
import { guard } from '@/lib/db';
import { listDiscovery } from '@/lib/discovery';

const Home=async()=>{
  const data=await guard(()=>listDiscovery(1,{kind:'',q:'',sort:'relevance'}));
  if(data==='missing')return <SetupNeeded/>;
  return <>
    <PageIntro eyebrow="Faro · datos públicos" title="Pistas para investigar"><p>Explora patrones en subvenciones y contratación, sigue sus fuentes y decide qué merece una pregunta más. El volcado histórico de concesiones abarca 2018 hasta marzo de 2022.</p></PageIntro>
    {data && data.rows.length ? <section><div className="flex flex-wrap items-baseline justify-between gap-2"><h2 className="font-display text-xl font-bold">Por dónde empezar</h2><Link href="/alertas" className="text-sm font-semibold text-accent underline">Ver todas las pistas</Link></div><div className="mt-3 grid gap-3 lg:grid-cols-3">{data.rows.slice(0,3).map(lead=><DiscoveryCard key={lead.key} lead={lead}/>)}</div></section>:<section className="rounded-xl border border-line bg-elev p-4 text-sm text-muted">Las pistas destacadas están pendientes de actualización. Puedes seguir explorando los datos y los indicadores.</section>}
    <div className="mt-6 flex flex-wrap gap-3"><Link className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-accent-ink" href="/alertas">Explorar pistas</Link><Link className="rounded-lg border border-line-strong px-4 py-2 text-sm font-semibold" href="/alertas/detectores">Todos los indicadores</Link><Link className="rounded-lg border border-line-strong px-4 py-2 text-sm font-semibold" href="/explorar/panel">Explorar las cifras</Link></div>
    <p className="mt-6 text-sm text-muted">Una pista es un punto de partida, no una conclusión. Las fechas, identidades y alcance de las fuentes deben comprobarse.</p>
  </>;
};export default Home;
