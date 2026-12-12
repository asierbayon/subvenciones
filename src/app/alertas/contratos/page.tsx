import { IndicatorIntro, IndicatorUnavailable, type MethodologyItem } from "@/components/alert-banner";
import { AlertFilterForm, AlertPager, AlertViews } from "@/components/alert-filters";
import { AlertResultsBar } from "@/components/alert-ui";
import { ContratoAlertCard } from "@/components/contratos-publicos";
import { EmptyState, SetupNeeded } from "@/components/setup-needed";
import { guard } from "@/lib/db";
import { parseAlertFilters, type AlertSearch } from "@/lib/alerts";
import { listContratos } from "@/lib/contratos";
import { formatNumber } from "@/lib/format";

export const metadata = { title: "Contratos públicos" };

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

const BASE_METHODOLOGY: MethodologyItem[] = [
  {
    label: "Cruce ayuda + contrato",
    text: "Buscamos el mismo NIF en ayudas y contratos en un plazo de 180 días. Comparamos organismos relacionados y, para contratos menores o sin convocatoria abierta, la misma administración.",
  },
  {
    label: "Contratos menores de importes similares",
    text: "Al menos 5 contratos menores del mismo órgano y adjudicatario en una banda numérica. Los datos históricos no identifican de forma fiable el tipo ni si el importe es adjudicación sin IVA; requieren comprobación.",
  },
];

const coverageItem = (meta: Record<string, string>): MethodologyItem | null => {
  const organismos = Number(meta.organismos ?? "");
  const conDir3 = Number(meta.organismos_dir3 ?? "");
  const conNombre = Number(meta.organismos_nombre ?? "");
  if (!Number.isFinite(organismos) || organismos <= 0) {
    return null;
  }
  const dir3Pct = Math.round((conDir3 / organismos) * 1000) / 10;
  const nombrePct = Math.round((conNombre / organismos) * 1000) / 10;
  return {
    label: "Cobertura del emparejamiento",
    text: `${formatNumber(conNombre)} de ${formatNumber(organismos)} organismos (${nombrePct} %) coinciden por nombre y ${formatNumber(conDir3)} (${dir3Pct} %) por código DIR3 único.`,
  };
};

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
  const coverage = coverageItem(loaded.meta);
  const methodology = coverage ? [...BASE_METHODOLOGY, coverage] : BASE_METHODOLOGY;

  return (
    <>
      <IndicatorIntro
        id="contratos"
        title={series ? "¿Quién acumula contratos menores de importes similares?" : paired ? "¿Quién obtuvo un contrato y una ayuda en fechas cercanas?" : undefined}
        methodology={methodology}
        note="La identificación del organismo es aproximada. Conviene comprobar cada expediente."
      >
        {series ? "Cada ficha agrupa al menos cinco contratos del mismo órgano con el mismo adjudicatario. Comparamos su importe medio con una cifra de referencia."
          : paired ? "El mismo NIF figura en un contrato y en una o varias ayudas. Mostramos cuántos días separan el contrato de la ayuda más cercana."
          : "Hay dos comparaciones. Una agrupa contratos menores de importes similares del mismo adjudicatario. La otra busca contratos y ayudas al mismo NIF con hasta 180 días de diferencia."}
      </IndicatorIntro>
      <AlertViews action="/alertas/contratos" label="Comparaciones de contratos" tipos={VIEWS}
        filters={{ ...filters, tipo: paired ? "con_ayuda" : series ? "menor_umbral" : "" }} />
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
        singular={series ? "serie de contratos" : paired ? "contrato con ayudas cercanas" : "resultado"}
        plural={series ? "series de contratos" : paired ? "contratos con ayudas cercanas" : "resultados"}
        total={loaded.total}
        shown={loaded.alerts.length}
        page={filters.page}
        pageSize={loaded.pageSize}
      />
      {loaded.alerts.length === 0 ? (
        <EmptyState>No hay resultados con estos filtros.</EmptyState>
      ) : (
        <ol className="grid gap-4">
          {loaded.alerts.map((alert) => (
            <li key={alert.id}>
              <ContratoAlertCard alert={alert} />
            </li>
          ))}
        </ol>
      )}
      <AlertPager path="/alertas/contratos" filters={filters} total={loaded.total} pageSize={loaded.pageSize} />
    </>
  );
};

export default ContratosAlertPage;
