import { ProjectBanner } from "@/components/project-links";
import { PuertasLink } from "@/components/puertas-link";
import Link from "next/link";
import { ArrowRight, Search, SlidersHorizontal } from "lucide-react";
import { CleanGetForm } from "@/components/clean-get-form";
import { PageIntro, SetupNeeded } from "@/components/setup-needed";
import { StatusScreen } from "@/components/status-screen";
import { CaseQueueRows } from "@/components/case-queue-rows";
import { guard } from "@/lib/db";
import { AlertTabs } from "@/components/alert-ui";
import { listCases } from "@/lib/cases";
import { DETECTOR_LABELS, investigationScopes, investigationHref } from "@/lib/case-labels";
import { parsePageNumber } from "@/lib/page-number";
import { listDiscovery } from '@/lib/discovery';
import { DiscoveryList } from '@/components/discovery-list';
import { Input, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { listingMetadata } from "@/lib/seo";

export const generateMetadata = ({ searchParams }: { searchParams: Promise<Search> }) =>
  listingMetadata(
    "/alertas",
    "Investigaciones sobre subvenciones públicas",
    "Explora pistas sobre el reparto de ayudas, los contratos públicos y la antigüedad de las empresas. Contrasta cada caso con las fuentes originales.",
    searchParams,
  );

type Search = Record<string, string | string[] | undefined>;
const first = (value: string | string[] | undefined) => Array.isArray(value) ? value[0] ?? "" : value ?? "";

const InvestigationTabs = ({ active, detector }: { active: string; detector?: string }) => (
  <AlertTabs label="Investigaciones" items={investigationScopes.map(({ scope, label }) => ({
    href: investigationHref({ scope, detector, page: 1 }),
    label,
    active: active === scope,
  }))} />
);

const ArchiveLink = () => (
  <Link href="/alertas/hallazgos" prefetch={false} className="mt-5 inline-block text-sm text-accent underline underline-offset-4">
    Ver cruces del archivo
  </Link>
);

const AlertasPage = async ({ searchParams }: { searchParams: Promise<Search> }) => {
  const params = await searchParams;
  const scope=first(params.scope);
  if (!scope || scope==='discover') {
    const filters={kind:first(params.tipo),q:first(params.q),sort:first(params.orden)};
    const discovery=await guard(()=>listDiscovery(parsePageNumber(first(params.page)),filters));

    if (!discovery || discovery === "missing") {
      return (
        <>
          <div className="mb-7">
            <StatusScreen
              illustration="archive"
              eyebrow="Investigaciones"
              title="¿Por dónde empezar?"
              actions={
                <Button asChild size="lg">
                  <Link href="/alertas/detectores">Explorar indicadores <ArrowRight size={17} aria-hidden /></Link>
                </Button>
              }
            >
              Las pistas destacadas aún no están disponibles. Consulta qué patrones busca PagasTú.es y qué fuentes necesitas para comprobarlos.
            </StatusScreen>
          </div>
          {discovery !== "missing" && <InvestigationTabs active="discover" />}
          {discovery === null && <div className="my-7 empty:hidden"><PuertasLink /></div>}
          <div className="grid gap-4 md:grid-cols-3">
            {[
              ["01", "Subvenciones", "Compara importes, fechas de concesión y concentración de las ayudas."],
              ["02", "Contratos públicos", "Cruza las ayudas con los contratos que adjudica el mismo organismo."],
              ["03", "Empresas y cargos", "Contrasta los datos del Registro Mercantil con las listas de cargos públicos."],
            ].map(([number, title, description]) => (
              <Link key={number} href={`/alertas/detectores#grupo-${number}`} className="group flex flex-col rounded-xl border border-line bg-elev p-6 hover:border-accent">
                <span className="font-mono text-sm text-accent">{number}</span>
                <h2 className="mt-6 text-xl font-bold group-hover:text-accent">{title}</h2>
                <p className="mt-2 mb-6 flex-1 text-muted">{description}</p>
                <span className="section-link">Ver indicadores <ArrowRight size={17} aria-hidden="true" /></span>
              </Link>
            ))}
          </div>
          {discovery === null && <ArchiveLink />}
          {discovery === "missing" && <p className="mt-6 text-sm text-muted">Para ver los expedientes, <Link className="text-accent underline" href="/concesiones">prepara el índice local de subvenciones</Link>.</p>}
        </>
      );
    }
    const kindLabel=({programme:'Cuota en convocatoria',procurement:'Contratación',young:'Registro y concesión'} as Record<string,string>)[discovery.filters.kind] ?? '';
    const active=[discovery.filters.q,kindLabel,discovery.filters.sort==='recent'?'Fecha más reciente':''].filter(Boolean);
    return <><PageIntro eyebrow="Investigaciones" title="Aquí hay hilo del que tirar."><p>¿Por qué crece la cuota de una entidad? ¿Qué hay detrás de varios expedientes casi idénticos? Abre cada pista y contrasta los documentos.</p></PageIntro>
      <InvestigationTabs active="discover" />
      {!active.length && discovery.page === 1 && (
        <div className="my-7 grid gap-5 lg:grid-cols-2 [&>a]:my-0 [&>a:only-child]:col-span-full">
          <PuertasLink />
          <ProjectBanner />
        </div>
      )}
      <section className="min-w-0" aria-labelledby="pistas-destacadas">
      <h2 id="pistas-destacadas" className="font-display text-xl font-bold">Pistas destacadas</h2>
      <p className="mt-1 mb-4 text-sm text-muted">Patrones en subvenciones, contratos y registros. Una coincidencia por sí sola no demuestra una irregularidad.</p>
      <div className="rounded-xl border border-line bg-elev p-4">
        <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold"><SlidersHorizontal aria-hidden="true" size={16} className="text-accent" />Filtrar pistas</h3>
        <CleanGetForm key={`${discovery.filters.kind}:${discovery.filters.q}:${discovery.filters.sort}`} action="/alertas" className="grid items-end gap-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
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
      {active.length && discovery.total ? <p className="mt-2 text-xs wrap-anywhere text-muted">Filtros activos: {active.join(' · ')} · <Link href="/alertas" className="text-accent underline">Limpiar</Link></p> : null}
      <DiscoveryList key={`${discovery.filters.kind}:${discovery.filters.q}:${discovery.filters.sort}:${discovery.page}`} initial={discovery}/>
      <details className="mt-6 text-sm text-muted"><summary className="cursor-pointer text-accent">Cómo se eligen estas pistas</summary><p className="mt-2">Las comparaciones de cuota exigen que aumente el importe del destinatario, al menos tres concesiones y tres destinatarios en ambos años, y que el total posterior conserve al menos la mitad del anterior. Para destacar primero se piden cinco destinatarios y al menos el 70 % del total anterior. Los expedientes se comparan por títulos en ventanas de hasta 90 días con al menos dos fechas diferentes; las fechas pueden ser de publicación o adjudicación. Las pistas registrales enlazan concesiones concretas con fechas recogidas en un extracto y una coincidencia por nombre.</p><p className="mt-2">Se alternan familias y se reduce la repetición de una entidad o un organismo. Se sitúan después los títulos que sugieren gastos rutinarios o se repiten entre varias contrapartes, los NIF de clasificación fiscal pública y las convocatorias que mencionan creación, empleo o COVID. El NIF no acredita titularidad. Las fechas, identidades y fuentes pueden necesitar comprobación; el orden es editorial y no es una medida de riesgo.</p></details><p className="mt-4 text-xs text-muted">El histórico de concesiones de Jaime Obregón abarca de 2018 a marzo de 2022. El archivo incorpora datos de la API de la BDNS desde 2022. La cobertura varía según el indicador.</p>
      {!active.length && discovery.page === 1 && <ArchiveLink />}
      </section></>;
  }
  const loaded = await guard(() => listCases(parsePageNumber(first(params.page)), first(params.detector), undefined, first(params.scope)));
  if (loaded === "missing") return <SetupNeeded section="Investigaciones" />;
  if (!loaded) return (
    <>
      <StatusScreen
        illustration="archive"
        eyebrow="Investigaciones"
        title="Casos pendientes de actualización"
        actions={<Button asChild size="lg"><Link href="/alertas/detectores">Ver indicadores</Link></Button>}
      >
        Aún no podemos mostrar los casos relacionados. En el catálogo puedes consultar los resultados de cada indicador.
      </StatusScreen>
      <InvestigationTabs active={scope} />
    </>
  );
  return <>
    <PageIntro eyebrow="Investigaciones" title={loaded.scope === "context" ? "Contexto descriptivo" : loaded.scope === "verify" ? "Fuentes por verificar" : "Casos documentados"}>
      <p>Casos por beneficiario, organismo y año; las agrupaciones de contratos se muestran por separado.</p>
    </PageIntro>
    <InvestigationTabs active={loaded.scope} detector={loaded.detector} />
    <div className="rounded-xl border border-line bg-subtle p-4 text-sm text-muted">
      Las señales de una misma fuente no son corroboración independiente. Las relaciones externas necesitan comprobación.
    </div>
    <div className="mt-5 flex flex-wrap items-end justify-between gap-4">
      <form key={`${loaded.scope}:${loaded.detector}`} action="/alertas" className="flex w-full flex-wrap items-end gap-3 sm:w-auto"><input type="hidden" name="scope" value={loaded.scope} /><label className="grid min-w-0 flex-1 gap-1.5 text-xs font-medium text-muted sm:w-72 sm:flex-none">Detector
        <Select name="detector" defaultValue={loaded.detector}>
          <option value="">Todos</option>{Object.entries(DETECTOR_LABELS).map(([key, label]) => <option value={key} key={key}>{label}</option>)}
        </Select>
      </label><Button type="submit">Filtrar</Button></form>
      <Link href="/alertas/detectores" className="text-sm font-medium text-accent underline">Ver todos los detectores y contexto de organismos</Link>
    </div>
    <CaseQueueRows key={`${loaded.scope}:${loaded.detector}:${loaded.page}`} initial={loaded} />
  </>;
};
export default AlertasPage;
