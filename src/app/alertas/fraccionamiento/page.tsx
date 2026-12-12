import Link from "next/link";
import { IndicatorUnavailable } from "@/components/alert-banner";
import { AlertFilterForm, AlertPager } from "@/components/alert-filters";
import { AlertResultsBar, alertLinkClass } from "@/components/alert-ui";
import { EmptyState, SetupNeeded } from "@/components/setup-needed";
import { DatabaseMissingError, guard } from "@/lib/db";
import { listFraccionamiento, parseAlertFilters, type AlertSearch } from "@/lib/alerts";
import { resultPage } from "@/lib/page-number";
import { GrantGroup } from "./grant-group";
import { PatternIntro } from "./pattern-intro";
import { listingMetadata } from "@/lib/seo";

export const generateMetadata = ({ searchParams }: { searchParams: Promise<AlertSearch> }) =>
  listingMetadata(
    "/alertas/fraccionamiento",
    "Subvenciones que se acercan a 200.000 €",
    "Compara las ayudas de un mismo beneficiario en una convocatoria, por separado y en conjunto. La proximidad a 200.000 € no demuestra fraccionamiento.",
    searchParams,
  );

const FraccionamientoPage = async ({ searchParams }: { searchParams: Promise<AlertSearch> }) => {
  const filters = parseAlertFilters(await searchParams);
  if (filters.tipo !== "suma" && filters.tipo !== "banda") filters.tipo = "";
  const loaded = await guard(async () => {
    try {
      return await listFraccionamiento(filters);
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
      <IndicatorUnavailable id="fraccionamiento">
        <p>
          El índice de concesiones está, pero todavía no se ha generado la tabla de alertas. En la raíz del proyecto:{" "}
          <code>python3 pipeline/alerts.py fraccionamiento</code>.
        </p>
      </IndicatorUnavailable>
    );
  }

  filters.page = resultPage(filters.page, loaded.total, loaded.pageSize);
  return (
    <>
      <PatternIntro filters={filters} counts={loaded.counts} />
      <div id="resultados">
        <AlertFilterForm
          key={filters.tipo}
          hiddenFields={{ tipo: filters.tipo }}
          clearHref={filters.tipo ? `/alertas/fraccionamiento?tipo=${filters.tipo}` : undefined}
          action="/alertas/fraccionamiento"
          filters={filters}
          ccaa={loaded.ccaa}
          anios={loaded.anios}
          organismos={loaded.organismos}
        />
        <AlertResultsBar
          total={loaded.total}
          singular="grupo de ayudas"
          plural="grupos de ayudas"
          shown={loaded.alerts.length}
          page={filters.page}
          pageSize={loaded.pageSize}
          extra={loaded.total > 1 && "Por puntuación descriptiva, de mayor a menor"}
        />
        {loaded.alerts.length === 0 ? (
          <EmptyState
            title="Sin grupos de ayudas"
            action={(filters.ccaa || filters.anio || filters.organismo || filters.tipo) && <Link href="/alertas/fraccionamiento" className={alertLinkClass}>Ver todos los grupos</Link>}
          >
            Prueba con otro año u organismo.
          </EmptyState>
        ) : (
          <ol className="grid gap-4">
            {loaded.alerts.map(alert => (
              <li key={alert.id} className="min-w-0"><GrantGroup alert={alert} /></li>
            ))}
          </ol>
        )}
        <AlertPager anchor="#resultados" path="/alertas/fraccionamiento" filters={filters} total={loaded.total} pageSize={loaded.pageSize} />
      </div>
    </>
  );
};

export default FraccionamientoPage;
