import { IndicatorTable } from "@/components/indicator-table";
import Link from "next/link";
import { IndicatorIntro, IndicatorUnavailable, type MethodologyItem } from "@/components/alert-banner";
import { AlertFilterForm, AlertPager } from "@/components/alert-filters";
import {
  AlertCard,
  AlertDisclosure,
  AlertMetaRow,
  AlertResultsBar,
  AlertTabs,
  InlinePercentBar,
  alertLinkClass,
} from "@/components/alert-ui";
import { EmptyState, SetupNeeded } from "@/components/setup-needed";
import { Badge } from "@/components/ui/badge";
import { alertQuery, listConcentracion, listRecurrentes, parseAlertFilters, type AlertSearch } from "@/lib/alerts";
import { DatabaseMissingError, guard } from "@/lib/db";
import { formatEuro, formatNumber } from "@/lib/format";

export const metadata = { title: "Concentración de ayudas" };

const METHODOLOGY: MethodologyItem[] = [
  {
    label: "Índice HHI (0 a 1)",
    text: "Suma los cuadrados de la cuota de cada beneficiario en subvenciones dinerarias. 0 es reparto total y 1 es un único perceptor.",
  },
  {
    label: "Umbral marcado",
    text: "Organismos con al menos 20 concesiones y 4 beneficiarios donde el HHI llega a 0,25 o el mayor beneficiario recibe al menos el 50 % del importe.",
  },
  {
    label: "Beneficiarios que repiten",
    text: "Entidades seleccionadas por filtros de NIF y nombre que reciben concesiones del mismo organismo al menos 4 años y suman 1 M€ o más; esos filtros no verifican su titularidad.",
  },
];

const percent = (value: number) =>
  new Intl.NumberFormat("es-ES", { style: "percent", maximumFractionDigits: 1 }).format(value);

const ConcentracionPage = async ({ searchParams }: { searchParams: Promise<AlertSearch> }) => {
  const raw = await searchParams;
  const filters = parseAlertFilters(raw);
  const repeticion = raw.repeticion;
  const showRepeticion = repeticion === "1" || (Array.isArray(repeticion) && repeticion[0] === "1");
  const loaded = await guard(async () => {
    try {
      const concentracion = await listConcentracion(filters);
      const recurrentes = showRepeticion ? await listRecurrentes(filters) : null;
      return { concentracion, recurrentes };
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
      <IndicatorUnavailable id="concentracion">
        <p>
          Ejecuta <code>python3 pipeline/alerts.py concentracion</code>.
        </p>
      </IndicatorUnavailable>
    );
  }

  const baseQuery = alertQuery(filters, { page: 1, pagina: 1 });
  const concentracionTabHref = `/alertas/concentracion${baseQuery}`;
  const recurrentesTabHref = baseQuery
    ? `/alertas/concentracion${baseQuery}&repeticion=1`
    : "/alertas/concentracion?repeticion=1";

  return (
    <>
      <IndicatorIntro
        id="concentracion"
        methodology={METHODOLOGY}
        note="Algunos programas se dirigen a pocas entidades."
      >
        {showRepeticion
          ? "Estos beneficiarios suman al menos un millón de euros en ayudas del mismo organismo en cuatro años distintos o más."
          : "Los porcentajes indican qué parte del dinero recibe el mayor beneficiario y cuánto suman los cinco primeros."}
        {showRepeticion && filters.anio && ` El filtro de ${filters.anio} selecciona beneficiarios. Los totales incluyen todos los años.`}
      </IndicatorIntro>
      <AlertTabs
        label="Vista de concentración"
        items={[
          { href: concentracionTabHref, label: "Por organismo", active: !showRepeticion },
          { href: recurrentesTabHref, label: "Quién repite", active: showRepeticion },
        ]}
      />
      <AlertFilterForm
        action="/alertas/concentracion"
        filters={filters}
        ccaa={loaded.concentracion.ccaa}
        anios={loaded.concentracion.anios}
        organismos={loaded.concentracion.organismos}
        hiddenFields={showRepeticion ? { repeticion: "1" } : undefined}
        clearHref={showRepeticion ? "/alertas/concentracion?repeticion=1" : "/alertas/concentracion"}
      />

      {!showRepeticion ? (
        <>
          <AlertResultsBar
            total={loaded.concentracion.total}
            shown={loaded.concentracion.rows.length}
            page={filters.page}
            pageSize={loaded.concentracion.pageSize}
            singular="organismo"
            plural="organismos"
            extra={`${formatNumber(loaded.concentracion.flagged)} con reparto concentrado`}
          />
          {loaded.concentracion.rows.length === 0 ? (
            <EmptyState>Ningún organismo con estos filtros.</EmptyState>
          ) : (
            <IndicatorTable
              caption="Reparto del importe por organismo"
              minimum="0,01"
              rows={loaded.concentracion.rows}
              detail={row => (
                <>
                  {row.alerta && <Badge tone="terra">Reparto concentrado</Badge>}
                  <details className="text-sm">
                    <summary className="cursor-pointer hover:text-accent">Ver cálculo</summary>
                    <p className="mt-1">
                      {formatNumber(row.nBeneficiarios)} beneficiarios · Índice de concentración (HHI) de {row.hhi.toLocaleString("es-ES", { maximumFractionDigits: 3 })} sobre 1.
                    </p>
                  </details>
                </>
              )}
              columns={[
                { label: "Mayor beneficiario", render: row => <InlinePercentBar ratio={row.top1} label={percent(row.top1)} /> },
                { label: "Los cinco mayores", render: row => <InlinePercentBar ratio={row.top5} label={percent(row.top5)} /> },
                { label: "Ayudas", render: row => formatNumber(row.n) },
                { label: "Total concedido", render: row => formatEuro(row.importe) },
              ]}
            />
          )}
          <AlertPager
            path="/alertas/concentracion"
            filters={filters}
            total={loaded.concentracion.total}
            pageSize={loaded.concentracion.pageSize}
          />
        </>
      ) : (
        <>
          <AlertResultsBar
            total={loaded.recurrentes?.total ?? 0}
            shown={loaded.recurrentes?.rows.length ?? 0}
            page={filters.pagina}
            pageSize={loaded.recurrentes?.pageSize ?? 15}
            singular="beneficiario recurrente"
            plural="beneficiarios recurrentes"
          />
          {!loaded.recurrentes || loaded.recurrentes.rows.length === 0 ? (
            <EmptyState>Ningún beneficiario recurrente con estos filtros.</EmptyState>
          ) : (
            <ol className="grid gap-4">
              {loaded.recurrentes.rows.map((row) => (
                <li key={row.id}>
                  <AlertCard
                    tone="accent"
                    badges={<Badge tone="accent">{row.nAnios} años con ayudas</Badge>}
                    title={
                      row.beneficiarioId ? (
                        <Link href={`/beneficiarios/${row.beneficiarioId}`} className={alertLinkClass}>
                          {row.nombre}
                        </Link>
                      ) : (
                        row.nombre
                      )
                    }
                    subtitle={
                      <AlertMetaRow
                        items={[row.organismo, row.ccaa, <span key="nif" className="font-mono">{row.nif}</span>]}
                      />
                    }
                    metric={formatEuro(row.importe)}
                    metricLabel={`${formatNumber(row.n)} ayudas en total`}
                  >
                    <AlertDisclosure label="Años e importe medio">
                      <p className="text-sm">{row.anios.join(", ")} · {formatEuro(row.importe / row.nAnios)} de media al año</p>
                    </AlertDisclosure>
                  </AlertCard>
                </li>
              ))}
            </ol>
          )}
          {loaded.recurrentes ? (
            <AlertPager
              path="/alertas/concentracion"
              filters={filters}
              total={loaded.recurrentes.total}
              pageSize={loaded.recurrentes.pageSize}
              field="pagina"
              extraParams={{ repeticion: "1" }}
            />
          ) : null}
        </>
      )}
    </>
  );
};

export default ConcentracionPage;
