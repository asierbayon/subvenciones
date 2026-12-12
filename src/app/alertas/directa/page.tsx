import { IndicatorTable } from "@/components/indicator-table";
import { IndicatorIntro, IndicatorUnavailable, type MethodologyItem } from "@/components/alert-banner";
import { AlertFilterForm, AlertPager } from "@/components/alert-filters";
import { AlertResultsBar } from "@/components/alert-ui";
import { EmptyState, SetupNeeded } from "@/components/setup-needed";
import { listDirecta, parseAlertFilters, type AlertSearch } from "@/lib/alerts";
import { DatabaseMissingError, guard } from "@/lib/db";
import { formatNumber } from "@/lib/format";

export const metadata = { title: "Concesión directa" };

const METHODOLOGY: MethodologyItem[] = [
  {
    label: "Palabras que buscamos",
    text: "El volcado de la BDNS no incluye el campo de procedimiento. Se buscan «concesión directa», «concessió directa» y «nominativ» en el título.",
  },
  {
    label: "Qué cubre",
    text: "Incluimos organismos con al menos 20 ayudas en dinero. Los ordenamos por el número de menciones por cada 100 ayudas. Si un título contiene ambos términos, suma dos menciones.",
  },
  {
    label: "Limitación",
    text: "Las ayudas directas que no mencionan el procedimiento en el título no entran en este recuento.",
  },
];

const DirectaPage = async ({ searchParams }: { searchParams: Promise<AlertSearch> }) => {
  const filters = { ...parseAlertFilters(await searchParams), anio: "" };
  const loaded = await guard(async () => {
    try {
      return await listDirecta(filters);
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
      <IndicatorUnavailable id="directa">
        <p>
          Ejecuta <code>python3 pipeline/alerts.py directa</code>.
        </p>
      </IndicatorUnavailable>
    );
  }

  return (
    <>
      <IndicatorIntro
        id="directa"
        methodology={METHODOLOGY}
        note="El título por sí solo no confirma cómo se concedió la ayuda."
      >
        Contamos los títulos que mencionan «concesión directa» o «nominativa». Un mismo título puede contar en ambas columnas.
      </IndicatorIntro>
      <AlertFilterForm
        action="/alertas/directa"
        filters={filters}
        ccaa={loaded.ccaa}
        anios={[]}
        organismos={loaded.organismos}
      />
      <AlertResultsBar
        total={loaded.total}
        shown={loaded.rows.length}
        page={filters.page}
        pageSize={loaded.pageSize}
        singular="organismo"
        plural="organismos"
      />
      {loaded.rows.length === 0 ? (
        <EmptyState>Ningún organismo con estos filtros.</EmptyState>
      ) : (
        <IndicatorTable
          caption="Menciones de concesión directa o nominativa por organismo"
          rows={loaded.rows}
          columns={[
            { label: "Total de ayudas", render: row => formatNumber(row.n) },
            { label: "Mencionan «directa»", render: row => formatNumber(row.nDirecta) },
            { label: "Mencionan «nominativa»", render: row => formatNumber(row.nNominativa) },
          ]}
        />
      )}
      <AlertPager path="/alertas/directa" filters={filters} total={loaded.total} pageSize={loaded.pageSize} />
    </>
  );
};

export default DirectaPage;
