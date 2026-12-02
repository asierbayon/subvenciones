import Link from "next/link";
import { PageIntro, SetupNeeded } from "@/components/setup-needed";
import { CaseQueueRows } from "@/components/case-queue-rows";
import { guard } from "@/lib/db";
import { DETECTOR_LINKS, listCases } from "@/lib/cases";
import { parsePageNumber } from "@/lib/page-number";

const detectorLabels: Record<string,string> = {
  alert_fraccion:"Patrones de importes", alert_outlier:"Importes atípicos", alert_borme_sociedad:"Sociedades",
  alert_borme_vinculo:"Registro compartido", alert_vinculo:"Cargos públicos", alert_puerta:"Trayectorias",
  alert_recurrente:"Recurrencia", alert_contrato:"Contratos públicos", procurement_legacy_lead:"Títulos repetidos de contratos", programme_share:"Cuota en convocatoria", registry_extinction_lead:"Anuncio registral por verificar", sanction_overlap:"Intervalo sancionador por verificar",
};
type Search = Record<string, string | string[] | undefined>;
const first = (value: string | string[] | undefined) => Array.isArray(value) ? value[0] ?? "" : value ?? "";

const AlertasPage = async ({ searchParams }: { searchParams: Promise<Search> }) => {
  const params = await searchParams;
  const loaded = await guard(() => listCases(parsePageNumber(first(params.page)), first(params.detector), undefined, first(params.scope)));
  if (loaded === "missing") return <SetupNeeded />;
  if (!loaded) return <>
    <PageIntro eyebrow="Revisión" title="Casos para revisar"><p>La cola todavía no está disponible o sus indicadores están pendientes de actualización.</p></PageIntro>
    <p className="text-sm text-muted">Puedes consultar los indicadores disponibles en el <Link className="text-accent underline" href="/alertas/detectores">catálogo de detectores</Link>.</p>
  </>;
  return <>
    <PageIntro eyebrow="Revisión" title={loaded.scope === "context" ? "Contexto descriptivo" : loaded.scope === "verify" ? "Fuentes por verificar" : "Casos para revisar"}>
      <p>Casos por beneficiario, organismo y año; las agrupaciones de contratos se muestran por separado.</p>
    </PageIntro>
    <div className="rounded-xl border border-line bg-subtle p-4 text-sm text-muted">
      Las señales de una misma fuente no son corroboración independiente. Las relaciones externas necesitan comprobación.
    </div>
    <div className="mt-4 flex flex-wrap gap-4 text-sm"><Link className="text-accent underline" href="/alertas">Prioridad de revisión</Link><Link className="text-accent underline" href="/alertas?scope=verify">Fuentes por verificar</Link><Link className="text-accent underline" href="/alertas?scope=context">Contexto descriptivo</Link></div>
    {loaded.scope === "review" && loaded.total === 0 ? <p className="mt-4 text-sm text-muted">No hay casos con prioridad de revisión. Las fuentes externas y su aplicabilidad aún pueden requerir comprobación; consulta las fuentes por verificar, el contexto descriptivo y el catálogo de detectores y el <Link className="text-accent underline" href="/fuentes">estado de las fuentes</Link>.</p> : null}
    <div className="mt-5 flex flex-wrap items-end justify-between gap-4">
      <form action="/alertas">{loaded.scope !== "review" ? <input type="hidden" name="scope" value={loaded.scope} /> : null}<label className="block text-sm font-medium">Detector
        <select name="detector" defaultValue={loaded.detector} className="ml-2 rounded-lg border border-line bg-elev p-2">
          <option value="">Todos</option>{Object.keys(DETECTOR_LINKS).map((key) => <option value={key} key={key}>{detectorLabels[key]}</option>)}
        </select>
      </label><button className="mt-2 rounded-lg border border-line-strong px-3 py-2 text-sm">Filtrar</button></form>
      <Link href="/alertas/detectores" className="text-sm font-medium text-accent underline">Ver todos los detectores y contexto de organismos</Link>
    </div>
    <CaseQueueRows key={`${loaded.scope}:${loaded.detector}:${loaded.page}`} initial={loaded} />
  </>;
};
export default AlertasPage;
