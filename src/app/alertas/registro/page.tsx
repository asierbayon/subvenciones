import Link from "@/components/result-link";
import { resultPage } from "@/lib/page-number";
import { RegistryIntro } from "./intro";
import { GroupHeader } from "./group-header";
import { Members } from "./members";
import { alertQuery } from "@/lib/alerts";
import { IndicatorUnavailable } from "@/components/alert-banner";
import { AlertFilterForm, AlertPager } from "@/components/alert-filters";
import {
  AlertDisclosure,
  AlertResultsBar,
  alertLinkClass,
} from "@/components/alert-ui";
import { EmptyState, SetupNeeded } from "@/components/setup-needed";
import { DatabaseMissingError, guard } from "@/lib/db";
import {
  listVinculos,
  parseAlertFilters,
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
          key={alertQuery(filters)}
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
                <li key={alert.id} id={anchor} className="min-w-0 scroll-mt-24">
                  <article className="rounded-xl border border-line bg-elev wrap-anywhere transition-colors hover:border-line-strong">
                    <GroupHeader alert={alert} />
                    <div className="border-y border-line bg-subtle/60 px-4 py-2 text-xs font-bold sm:px-6 md:grid md:grid-cols-[minmax(0,1fr)_20%_11rem] md:gap-5">
                      <h3>Reparto por empresa</h3>
                      <span className="hidden md:block">Parte del total</span>
                      <span className="hidden text-right md:block">Importe recibido</span>
                    </div>
                    <div className="mx-4 sm:mx-6">
                      <Members members={previewMembers} total={alert.importe} fallback={fallback} />
                      <footer className="flex flex-wrap items-baseline gap-x-6 gap-y-1 border-t border-line py-3">
                        <Members members={remainingMembers} total={alert.importe} fallback={fallback} remaining />
                        <AlertDisclosure label="Por qué aparece aquí">
                          <p className="max-w-4xl text-sm leading-relaxed text-muted">{alert.motivo}</p>
                        </AlertDisclosure>
                      </footer>
                    </div>
                  </article>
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
