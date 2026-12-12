import { StatisticsIntro } from "./intro";
import { resultPage } from "@/lib/page-number";
import { IndicatorTable } from "@/components/indicator-table";
import Link from "next/link";
import { IndicatorUnavailable } from "@/components/alert-banner";
import { AlertFilterForm, AlertPager } from "@/components/alert-filters";
import {
  AlertCard,
  AlertFactStrip,
  AlertDisclosure,
  AlertMetaRow,
  AlertResultsBar,
  InlinePercentBar,
  alertLinkClass,
} from "@/components/alert-ui";
import { EmptyState, SetupNeeded } from "@/components/setup-needed";
import {
  listBenford,
  listOutliers,
  listRedondo,
  parseAlertFilters,
  type AlertSearch,
} from "@/lib/alerts";
import { DatabaseMissingError, guard } from "@/lib/db";
import { formatEuro, formatNumber } from "@/lib/format";

export const metadata = { title: "Señales estadísticas" };

const multipleLabel = (importe: number, mediana: number) => {
  if (mediana <= 0) {
    return "—";
  }
  const ratio = importe / mediana;
  return `${ratio.toLocaleString("es-ES", { maximumFractionDigits: ratio >= 10 ? 0 : 1 })} veces el importe habitual`;
};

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
          <EmptyState>
            No hay resultados con estos filtros.
            <Link className={alertLinkClass} href={`/alertas/estadistica?tipo=${kind}`}>Quitar filtros</Link>
          </EmptyState>
        ) : loaded.kind === "atipico" ? (
          <ol className="grid gap-4">
            {loaded.data.rows.map((row) => (
              <li key={row.id}>
                <AlertCard
                  tone="terra"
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
                      items={[row.organismo, row.ccaa, row.tipo, <span key="nif" className="font-mono">{row.nif}</span>]}
                    />
                  }
                  metric={formatEuro(row.importe)}
                  metricLabel={multipleLabel(row.importe, row.mediana)}
                  footer={
                    <div className="flex flex-wrap items-baseline justify-between gap-3 text-sm">
                      <Link href={`/concesiones/${row.concesionId}`} className={alertLinkClass}>Ver concesión y convocatoria</Link>
                      <AlertDisclosure label="Ver cálculo">
                        <p className="max-w-xl text-muted">
                          El múltiplo se calcula dividiendo el importe de esta ayuda por la mediana del grupo.
                          La desviación de esta ayuda es de {row.zeta.toLocaleString("es-ES", { maximumFractionDigits: 1 })} (z).
                        </p>
                      </AlertDisclosure>
                    </div>
                  }
                >
                  <AlertFactStrip columns={3} items={[
                    { label: "Ayudas comparables", value: formatNumber(row.nGrupo) },
                    { label: "Importe habitual", value: formatEuro(row.mediana), hint: "Mediana del grupo" },
                    { label: "Diferencia con la mediana", value: formatEuro(row.importe - row.mediana), highlight: true },
                  ]} />
                </AlertCard>
              </li>
            ))}
          </ol>
        ) : loaded.kind === "redondo" ? (
          <IndicatorTable
            caption="Ayudas en múltiplos de mil euros"
            statisticalSample
            minimum="1000"
            rows={loaded.data.rows}
            columns={[
              { label: "Ayudas con cifra redonda", render: row => `${formatNumber(Math.round(row.cuota * row.n))} de ${formatNumber(row.n)}` },
              {
                label: "Este organismo",
                render: row => <InlinePercentBar ratio={row.cuota} label={`${(row.cuota * 100).toLocaleString("es-ES", { maximumFractionDigits: 1 })} %`} />,
              },
              { label: "Todos los organismos", render: row => `${(row.cuotaGlobal * 100).toLocaleString("es-ES", { maximumFractionDigits: 1 })} %` },
              { label: "Diferencia", render: row => `+${((row.cuota - row.cuotaGlobal) * 100).toLocaleString("es-ES", { maximumFractionDigits: 1 })} puntos` },
            ]}
          />
        ) : (
          <IndicatorTable
            caption="Diferencia respecto a la ley de Benford por organismo"
            statisticalSample
            minimum="1"
            rows={loaded.data.rows}
            columns={[
              { label: "Ayudas", render: row => formatNumber(row.n) },
              { label: "Diferencia media por cifra", render: row => `${(row.mad * 100).toLocaleString("es-ES", { maximumFractionDigits: 2 })} puntos porcentuales` },
              { label: "Referencia", render: () => "3 puntos" },
            ]}
          />
        )}
        <AlertPager path="/alertas/estadistica" anchor="#resultados" filters={active} total={total} pageSize={pageSize} />
      </div>
    </>
  );
};

export default EstadisticaPage;
