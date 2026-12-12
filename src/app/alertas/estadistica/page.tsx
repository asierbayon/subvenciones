import { StatisticsIntro } from "./intro";
import { resultPage } from "@/lib/page-number";
import { AgencyResults, HighGrant } from "./results";
import Link from "next/link";
import { IndicatorUnavailable } from "@/components/alert-banner";
import { AlertFilterForm, AlertPager } from "@/components/alert-filters";
import { AlertResultsBar, alertLinkClass } from "@/components/alert-ui";
import { EmptyState, SetupNeeded } from "@/components/setup-needed";
import {
  listBenford,
  listOutliers,
  listRedondo,
  parseAlertFilters,
  type AlertSearch,
} from "@/lib/alerts";
import { DatabaseMissingError, guard } from "@/lib/db";
import { listingMetadata } from "@/lib/seo";

export const generateMetadata = ({ searchParams }: { searchParams: Promise<AlertSearch> }) =>
  listingMetadata(
    "/alertas/estadistica",
    "Análisis estadístico de las subvenciones",
    "Compara ayudas con la mediana de su grupo y consulta la frecuencia de cifras redondas. ¿Cómo se distribuye el primer dígito frente a la ley de Benford?",
    searchParams,
  );

const EstadisticaPage = async ({ searchParams }: { searchParams: Promise<AlertSearch> }) => {
  const filters = { ...parseAlertFilters(await searchParams), anio: "" };
  const kind = filters.tipo === "redondo" || filters.tipo === "benford" ? filters.tipo : "atipico";
  const active = { ...filters, tipo: kind };

  const loaded = await guard(async () => {
    try {
      if (kind === "redondo") {
        const data = await listRedondo(filters);
        return { kind: "redondo" as const, data };
      }
      if (kind === "benford") {
        const data = await listBenford(filters);
        return { kind: "benford" as const, data };
      }
      const data = await listOutliers(filters);
      return { kind: "atipico" as const, data };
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
      <IndicatorUnavailable id="estadistica">
        <p>
          Ejecuta <code>python3 pipeline/alerts.py estadistica</code>.
        </p>
      </IndicatorUnavailable>
    );
  }

  const { total, counts, pageSize, ccaa, organismos } = loaded.data;
  active.page = resultPage(active.page, total, pageSize);
  const order = {
    atipico: "Por desviación respecto a la media",
    redondo: "Por porcentaje de cifras redondas",
    benford: "Por diferencia media respecto a Benford",
  };

  return (
    <>
      <StatisticsIntro filters={active} kind={kind} counts={counts} />
      <div id="resultados">
        <AlertFilterForm
          key={kind}
          action="/alertas/estadistica"
          filters={active}
          ccaa={ccaa}
          anios={[]}
          organismos={organismos}
          hiddenFields={{ tipo: kind }}
          clearHref={`/alertas/estadistica?tipo=${kind}`}
        />
        <AlertResultsBar
          total={total}
          shown={loaded.data.rows.length}
          page={active.page}
          pageSize={pageSize}
          singular={kind === "atipico" ? "ayuda" : "organismo"}
          plural={kind === "atipico" ? "ayudas" : "organismos"}
          extra={total > 1 && order[kind]}
        />
        {!total ? (
          <EmptyState
            title="Sin coincidencias"
            action={(filters.ccaa || filters.organismo) && <Link className={alertLinkClass} href={`/alertas/estadistica?tipo=${kind}`}>Quitar filtros</Link>}
          >
            Prueba con otro organismo o cambia de indicador estadístico.
          </EmptyState>
        ) : loaded.kind === "atipico" ? (
          <ol className="grid gap-4">
            {loaded.data.rows.map(row => (
              <li key={row.id} className="min-w-0"><HighGrant row={row} /></li>
            ))}
          </ol>
        ) : (
          <AgencyResults kind={loaded.kind} rows={loaded.data.rows} />
        )}
        <AlertPager path="/alertas/estadistica" anchor="#resultados" filters={active} total={total} pageSize={pageSize} />
      </div>
    </>
  );
};

export default EstadisticaPage;
