import Link from "@/components/result-link";
import { resultPage } from "@/lib/page-number";
import { RegistryIntro } from "./intro";
import { Members } from "./members";
import { alertQuery } from "@/lib/alerts";
import { IndicatorUnavailable } from "@/components/alert-banner";
import { AlertFilterForm, AlertPager } from "@/components/alert-filters";
import {
  AlertCard,
  AlertDisclosure,
  AlertMetaRow,
  AlertResultsBar,
  alertLinkClass,
} from "@/components/alert-ui";
import { EmptyState, SetupNeeded } from "@/components/setup-needed";
import { Badge } from "@/components/ui/badge";
import { DatabaseMissingError, guard } from "@/lib/db";
import { formatEuro, formatNumber } from "@/lib/format";
import {
  listVinculos,
  parseAlertFilters,
  vinculoLabel,
  VINCULO_TIPOS,
  type AlertSearch,
} from "@/lib/registro";
import { listingMetadata } from "@/lib/seo";

export const generateMetadata = ({ searchParams }: { searchParams: Promise<AlertSearch> }) =>
  listingMetadata(
    "/alertas/registro",
    "Empresas con ayudas y datos mercantiles en común",
    "Consulta qué empresas reciben ayudas del mismo organismo y comparten domicilio o nombres de administradores o socios en el Registro Mercantil.",
    searchParams,
  );

const RegistroPage = async ({ searchParams }: { searchParams: Promise<AlertSearch> }) => {
  const params = await searchParams;
  const filters = parseAlertFilters(params);
  if (!VINCULO_TIPOS.some(item => item.value === filters.tipo)) filters.tipo = "";
  const loaded = await guard(async () => {
    try {
      return await listVinculos(filters);
    } catch (error) {
      if (error instanceof DatabaseMissingError) {
        throw error;
      }
      const message = error instanceof Error ? error.message : "";
      if (message.includes("no such table")) {
        return null;
      }
      throw error;
    }
  });
  if (loaded === "missing") {
    return <SetupNeeded />;
  }
  if (!loaded) {
    return (
      <IndicatorUnavailable id="registro">
        <p>
          Ejecuta <code>python3 pipeline/borme.py run</code>. Hace falta el índice de concesiones y el extracto del
          BORME. El paso es opcional.
        </p>
      </IndicatorUnavailable>
    );
  }

  filters.page = resultPage(filters.page, loaded.total, loaded.pageSize);
  const clearHref = filters.tipo ? `/alertas/registro?tipo=${filters.tipo}` : "/alertas/registro";

  return (
    <>
      <RegistryIntro filters={filters} counts={loaded.counts} />
      <div id="resultados">
        <AlertFilterForm
          key={filters.tipo}
          hiddenFields={{ tipo: filters.tipo }}
          clearHref={clearHref}
          action="/alertas/registro"
          filters={filters}
          ccaa={loaded.ccaa}
          anios={loaded.anios}
          organismos={loaded.organismos}
        />
        <AlertResultsBar
          total={loaded.total}
          shown={loaded.alerts.length}
          page={filters.page}
          pageSize={loaded.pageSize}
          extra={loaded.total > 1 && "Por número de empresas e importe total"}
          singular="grupo"
          plural="grupos"
        />
        {loaded.alerts.length === 0 ? (
          <EmptyState title="Sin grupos de empresas"
            action={<Link className={alertLinkClass} href={clearHref}>Quitar filtros</Link>}>
            Prueba con otro año o cambia el dato que comparten las empresas.
          </EmptyState>
        ) : (
          <ol className="grid gap-4">
            {loaded.alerts.map((alert) => {
              const previewMembers = alert.miembros.slice(0, 3);
              const remainingMembers = alert.miembros.slice(3);

              const query = new URLSearchParams(alertQuery(filters));
              query.set("grupo", String(alert.id));
              const anchor = `grupo-${alert.id}`;
              const fallback = params.grupo === String(alert.id) ? undefined : `/alertas/registro?${query}#${anchor}`;

              return (
                <li key={alert.id} id={anchor}>
                  <AlertCard
                    tone="terra"
                    badges={
                      <>
                        <Badge tone="terra">{vinculoLabel(alert.tipo)}</Badge>
                        <Badge tone="accent">{formatNumber(alert.nBeneficiarios)} sociedades</Badge>
                      </>
                    }
                    title={<><span className="block text-sm font-medium tracking-normal text-muted">Dato que coincide en el Registro Mercantil</span>{alert.etiqueta}</>}
                    subtitle={<AlertMetaRow items={[alert.organismo, alert.ccaa, alert.anio > 0 && `Última ayuda en ${alert.anio}`]} />}
                    metric={formatEuro(alert.importe)}
                    metricLabel="Total de las empresas · Todos los años"
                    footer={
                      <>
                        <Members members={remainingMembers} total={alert.importe} fallback={fallback} remaining />
                        <AlertDisclosure label="Por qué aparece aquí">
                          <p className="text-sm leading-relaxed text-muted">{alert.motivo}</p>
                        </AlertDisclosure>
                      </>
                    }
                  >
                    <p className="mb-2 text-sm font-semibold">Cuánto recibió cada empresa de este organismo</p>
                    <Members members={previewMembers} total={alert.importe} fallback={fallback} />
                  </AlertCard>
                </li>
              );
            })}
          </ol>
        )}
        <AlertPager anchor="#resultados" path="/alertas/registro" filters={filters} total={loaded.total} pageSize={loaded.pageSize} />
      </div>
    </>
  );
};

export default RegistroPage;
