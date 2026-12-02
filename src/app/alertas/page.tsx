import Link from "next/link";
import { Search, SlidersHorizontal } from "lucide-react";
import { AlertTypeNav } from "@/components/alert-type-nav";
import { CleanGetForm } from "@/components/clean-get-form";
import { PageIntro, SetupNeeded } from "@/components/setup-needed";
import { CaseQueueRows } from "@/components/case-queue-rows";
import { guard } from "@/lib/db";
import { DETECTOR_LINKS, listCases } from "@/lib/cases";
import { DETECTOR_LABELS } from "@/lib/case-labels";
import { parsePageNumber } from "@/lib/page-number";
import { listDiscovery } from '@/lib/discovery';
import { DiscoveryList } from '@/components/discovery-list';
import { Input, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

type Search = Record<string, string | string[] | undefined>;
const first = (value: string | string[] | undefined) => Array.isArray(value) ? value[0] ?? "" : value ?? "";

const AlertasPage = async ({ searchParams }: { searchParams: Promise<Search> }) => {
  const params = await searchParams;
  const scope=first(params.scope);
  if (!scope || scope==='discover') {
    const filters={kind:first(params.tipo),q:first(params.q),sort:first(params.orden)};
    const discovery=await guard(()=>listDiscovery(parsePageNumber(first(params.page)),filters));

    if (!discovery || discovery === 'missing') return <>
      <PageIntro eyebrow="Investigaciones" title="Explora las alertas"><p>Elige un tipo de alerta para consultar los patrones y sus fuentes.</p></PageIntro>
      <div className="grid items-start gap-6 lg:grid-cols-[16rem_minmax(0,1fr)]"><AlertTypeNav />{discovery === 'missing' ? <SetupNeeded /> : <p className="rounded-xl border border-line bg-elev p-6 text-sm text-muted">Las pistas destacadas están pendientes de actualización. Puedes consultar los indicadores por tipo.</p>}</div>
    </>;
    const kindLabel=({programme:'Cuota en convocatoria',procurement:'Contratación',young:'Registro y concesión'} as Record<string,string>)[discovery.filters.kind] ?? '';
    const active=[discovery.filters.q,kindLabel,discovery.filters.sort==='recent'?'Fecha más reciente':''].filter(Boolean);
    return <><PageIntro eyebrow="Investigaciones" title="Explora las alertas"><p>Filtra por tipo, encuentra una entidad y consulta los datos detrás de cada pista.</p></PageIntro>
      <div className="grid items-start gap-6 lg:grid-cols-[16rem_minmax(0,1fr)]">
      <AlertTypeNav />
      <section className="min-w-0" aria-labelledby="pistas-destacadas">
      <h2 id="pistas-destacadas" className="font-display text-xl font-bold">Pistas destacadas</h2>
      <p className="mt-1 mb-4 text-sm text-muted">Una selección de patrones en subvenciones, contratos y registros.</p>
      <div className="rounded-xl border border-line bg-elev p-4">
        <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold"><SlidersHorizontal aria-hidden="true" size={16} className="text-accent" />Filtrar pistas</h3>
        <CleanGetForm key={`${discovery.filters.kind}:${discovery.filters.q}:${discovery.filters.sort}`} action="/alertas" className="grid items-end gap-4 sm:grid-cols-2">
          <label className="grid min-w-0 gap-1.5 text-xs font-medium text-muted">
            Buscar
            <span className="relative"><Search aria-hidden="true" size={16} className="pointer-events-none absolute top-3.5 left-3 text-muted" /><Input className="h-11 pl-9" name="q" defaultValue={discovery.filters.q} placeholder="Entidad, organismo u objeto" /></span>
          </label>
          <label className="grid min-w-0 gap-1.5 text-xs font-medium text-muted">
            Tipo de pista
            <Select className="h-11" name="tipo" defaultValue={discovery.filters.kind}>
              <option value="">Todas las pistas</option>
              <option value="programme">Cuota en convocatoria</option>
              <option value="procurement">Contratación</option>
              <option value="young">Registro y concesión</option>
            </Select>
          </label>
          <label className="grid min-w-0 gap-1.5 text-xs font-medium text-muted">
            Orden
            <Select className="h-11" name="orden" defaultValue={discovery.filters.sort}>
              <option value="relevance">Relevancia</option>
              <option value="recent">Fecha más reciente</option>
            </Select>
          </label>
          <Button type="submit" className="h-11">Aplicar filtros</Button>
        </CleanGetForm>
      </div>
      {active.length?<p className="mt-2 text-xs text-muted">Filtros activos: {active.join(' · ')} · <Link href="/alertas" className="text-accent underline">Limpiar</Link></p>:null}
      <DiscoveryList key={`${discovery.filters.kind}:${discovery.filters.q}:${discovery.filters.sort}:${discovery.page}`} initial={discovery}/>
      <details className="mt-6 text-sm text-muted"><summary className="cursor-pointer text-accent">Cómo se eligen estas pistas</summary><p className="mt-2">Las comparaciones de cuota exigen que aumente el importe del destinatario, al menos tres concesiones y tres destinatarios en ambos años, y que el total posterior conserve al menos la mitad del anterior. Para destacar primero se piden cinco destinatarios y al menos el 70 % del total anterior. Los expedientes se comparan por títulos en ventanas de hasta 90 días con al menos dos fechas diferentes; las fechas pueden ser de publicación o adjudicación. Las pistas registrales enlazan concesiones concretas con fechas recogidas en un extracto y una coincidencia por nombre.</p><p className="mt-2">Se alternan familias y se reduce la repetición de una entidad o un organismo. Se sitúan después los títulos que sugieren gastos rutinarios o se repiten entre varias contrapartes, los NIF de clasificación fiscal pública y las convocatorias que mencionan creación, empleo o COVID. El NIF no acredita titularidad. Las fechas, identidades y fuentes pueden necesitar comprobación; el orden es editorial y no es una medida de riesgo.</p></details><p className="mt-4 text-xs text-muted">Histórico BDNS: 2018–marzo de 2022. Una pista no acredita una irregularidad.</p></section></div></>;
  }
  const loaded = await guard(() => listCases(parsePageNumber(first(params.page)), first(params.detector), undefined, first(params.scope)));
  if (loaded === "missing") return <SetupNeeded />;
  if (!loaded) return <>
    <PageIntro eyebrow="Investigaciones" title="Casos relacionados"><p>Los casos todavía no están disponibles o sus indicadores están pendientes de actualización.</p></PageIntro>
    <p className="text-sm text-muted">Puedes consultar los indicadores disponibles en el <Link className="text-accent underline" href="/alertas/detectores">catálogo de detectores</Link>.</p>
  </>;
  return <>
    <PageIntro eyebrow="Investigaciones" title={loaded.scope === "context" ? "Contexto descriptivo" : loaded.scope === "verify" ? "Fuentes por verificar" : "Casos documentados"}>
      <p>Casos por beneficiario, organismo y año; las agrupaciones de contratos se muestran por separado.</p>
    </PageIntro>
    <div className="rounded-xl border border-line bg-subtle p-4 text-sm text-muted">
      Las señales de una misma fuente no son corroboración independiente. Las relaciones externas necesitan comprobación.
    </div>
    <div className="mt-4 flex flex-wrap gap-4 text-sm"><Link className="text-accent underline" href="/alertas">Pistas para investigar</Link><Link className="text-accent underline" href="/alertas?scope=review">Casos documentados</Link><Link className="text-accent underline" href="/alertas?scope=verify">Fuentes por verificar</Link><Link className="text-accent underline" href="/alertas?scope=context">Contexto descriptivo</Link></div>
    {loaded.scope === "review" && loaded.total === 0 ? <p className="mt-4 text-sm text-muted">No hay casos documentados con estos filtros. Las fuentes externas y su aplicabilidad aún pueden requerir comprobación; consulta las fuentes por verificar, el contexto descriptivo y el catálogo de detectores y el <Link className="text-accent underline" href="/fuentes">estado de las fuentes</Link>.</p> : null}
    <div className="mt-5 flex flex-wrap items-end justify-between gap-4">
      <form action="/alertas" className="flex w-full flex-wrap items-end gap-3 sm:w-auto"><input type="hidden" name="scope" value={loaded.scope} /><label className="grid min-w-0 flex-1 gap-1.5 text-xs font-medium text-muted sm:w-72 sm:flex-none">Detector
        <Select name="detector" defaultValue={loaded.detector}>
          <option value="">Todos</option>{Object.keys(DETECTOR_LINKS).map((key) => <option value={key} key={key}>{DETECTOR_LABELS[key] ?? key}</option>)}
        </Select>
      </label><Button type="submit">Filtrar</Button></form>
      <Link href="/alertas/detectores" className="text-sm font-medium text-accent underline">Ver todos los detectores y contexto de organismos</Link>
    </div>
    <CaseQueueRows key={`${loaded.scope}:${loaded.detector}:${loaded.page}`} initial={loaded} />
  </>;
};
export default AlertasPage;
