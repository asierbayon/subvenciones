import Link from "next/link";
import { ContractsIntro } from "./intro";
import { resultPage } from "@/lib/page-number";
import { IndicatorUnavailable } from "@/components/alert-banner";
import { AlertFilterForm, AlertPager } from "@/components/alert-filters";
import { AlertResultsBar, alertLinkClass } from "@/components/alert-ui";
import { ContractResult } from "./result";
import { EmptyState, SetupNeeded } from "@/components/setup-needed";
import { guard } from "@/lib/db";
import { parseAlertFilters, type AlertSearch } from "@/lib/alerts";
import { listContratos } from "@/lib/contratos";
import { listingMetadata } from "@/lib/seo";

export const generateMetadata = ({ searchParams }: { searchParams: Promise<AlertSearch> }) =>
  listingMetadata(
    "/alertas/contratos",
    "Contratos menores y subvenciones a proveedores",
    "Revisa series de contratos menores de importes similares y consulta qué adjudicatarios recibieron ayudas hasta 180 días antes o después de un contrato.",
    searchParams,
  );

const VIEWS = [
  { value: "menor_umbral", label: "Contratos menores repetidos" },
  { value: "con_ayuda", label: "Contrato y ayuda" },
];

const TIPOS = [
  ...VIEWS,
  { value: "menor", label: "Contrato menor" },
  { value: "sin_concurrencia", label: "Sin convocatoria abierta" },
  { value: "mismo_organo", label: "Mismo órgano" },
  { value: "organo_superior", label: "Misma jerarquía" },
  { value: "misma_administracion", label: "Misma administración" },
];

const ContratosAlertPage = async ({ searchParams }: { searchParams: Promise<AlertSearch> }) => {
  const filters = parseAlertFilters(await searchParams);
  if (!TIPOS.some(({ value }) => value === filters.tipo)) filters.tipo = "";
  const loaded = await guard(() => listContratos(filters));
  if (loaded === "missing") {
    return <SetupNeeded />;
  }
  if (!loaded) {
    return (
      <IndicatorUnavailable id="contratos">
        <p>
          El índice de concesiones está, pero todavía no se ha cruzado con la PLACSP. En la raíz del proyecto:{" "}
          <code>python3 pipeline/contratos.py</code>. El paso es opcional y no hace falta para el resto de PagasTú.es.
        </p>
      </IndicatorUnavailable>
    );
  }

  const series = filters.tipo === "menor_umbral";
  const paired = ["con_ayuda", "mismo_organo", "organo_superior", "misma_administracion"].includes(filters.tipo);
  const view = series ? "menor_umbral" : paired ? "con_ayuda" : "todos";
  const order = series ? "Por puntuación descriptiva"
    : paired || !loaded.counts.menor_umbral ? "Por relación entre organismos y procedimiento"
    : "Primero las series de contratos menores";
  filters.page = resultPage(filters.page, loaded.total, loaded.pageSize);

  return (
    <>
      <ContractsIntro filters={filters} view={view} counts={loaded.counts} meta={loaded.meta} />
      <div id="resultados">
        <AlertFilterForm
          key={filters.tipo}
          action="/alertas/contratos"
          filters={filters}
          ccaa={loaded.ccaa}
          anios={loaded.anios}
          organismos={loaded.organismos}
          tipos={TIPOS}
        />
        <AlertResultsBar
          singular={series ? "serie de contratos" : paired ? "contrato con ayuda" : "resultado"}
          plural={series ? "series de contratos" : paired ? "contratos con ayuda" : "resultados"}
          total={loaded.total}
          extra={loaded.total > 1 && order}
          shown={loaded.alerts.length}
          page={filters.page}
          pageSize={loaded.pageSize}
        />
        {loaded.alerts.length === 0 ? (
          <EmptyState
            title="Sin coincidencias en contratos"
            action={(filters.ccaa || filters.anio || filters.organismo || filters.tipo) && (
              <Link className={alertLinkClass} href="/alertas/contratos#resultados">Quitar filtros</Link>
            )}
          >
            Prueba con otra comparación o amplía la búsqueda a más organismos.
          </EmptyState>
        ) : (
          <ol className="grid gap-4">
            {loaded.alerts.map((alert) => (
              <li key={alert.id} className="min-w-0">
                <ContractResult alert={alert} />
              </li>
            ))}
          </ol>
        )}
        <AlertPager anchor="#resultados" path="/alertas/contratos" filters={filters} total={loaded.total} pageSize={loaded.pageSize} />
      </div>
    </>
  );
};

export default ContratosAlertPage;
