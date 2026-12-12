import { IndicatorTable } from "@/components/indicator-table";
import Link from "next/link";
import { IndicatorIntro, IndicatorUnavailable, type MethodologyItem } from "@/components/alert-banner";
import { AlertFilterForm, AlertPager } from "@/components/alert-filters";
import {
  AlertCard,
  AlertFactStrip,
  AlertDisclosure,
  AlertMetaRow,
  AlertResultsBar,
  AlertTabs,
  InlinePercentBar,
  alertLinkClass,
} from "@/components/alert-ui";
import { EmptyState, SetupNeeded } from "@/components/setup-needed";
import {
  alertQuery,
  listBenford,
  listOutliers,
  listRedondo,
  parseAlertFilters,
  type AlertFilters,
  type AlertSearch,
} from "@/lib/alerts";
import { DatabaseMissingError, guard } from "@/lib/db";
import { formatEuro, formatNumber } from "@/lib/format";

export const metadata = { title: "Señales estadísticas" };

const TABS = [
  { value: "atipico", label: "Ayudas muy altas" },
  { value: "redondo", label: "Cifras redondas" },
  { value: "benford", label: "Primer dígito" },
] as const;

const METHODOLOGY: MethodologyItem[] = [
  {
    label: "Ayudas muy altas",
    text: "En grupos de al menos 40 ayudas, el logaritmo del importe se aleja de la media al menos 3,5 desviaciones típicas por encima. Mostramos hasta 4.000 casos, empezando por los más alejados.",
  },
  {
    label: "Cifras redondas",
    text: "Comparamos ayudas de al menos 1.000 €. Mostramos organismos con 80 o más de estas ayudas cuya cuota de múltiplos de 1.000 € supera en más de 20 puntos la media global.",
  },
  {
    label: "Primer dígito",
    text: "Para cada cifra calculamos la diferencia absoluta entre los dos porcentajes. La media debe superar los 3 puntos. Exigimos al menos 500 ayudas desde 1 € y un máximo de al menos 100 veces el mínimo.",
  },
];

const multipleLabel = (importe: number, mediana: number) => {
  if (mediana <= 0) {
    return "—";
  }
  const ratio = importe / mediana;
  return `${ratio.toLocaleString("es-ES", { maximumFractionDigits: ratio >= 10 ? 0 : 1 })} veces el importe habitual`;
};

const EstadisticaShell = ({
  filters,
  kind,
  ccaa,
  organismos,
  total,
  shown,
  pageSize,
  noun,
  children,
}: {
  filters: AlertFilters;
  kind: string;
  ccaa: string[];
  organismos: string[];
  total: number;
  shown: number;
  pageSize: number;
  noun: { singular: string; plural: string };
  children: React.ReactNode;
}) => (
  <>
    <IndicatorIntro
      id="estadistica"
      title={kind === "atipico" ? "¿Qué ayudas superan con mucho el importe habitual?"
        : kind === "redondo" ? "¿Dónde se conceden más ayudas en múltiplos de 1.000 €?"
          : "¿Con qué cifra empiezan los importes?"}
      methodology={METHODOLOGY}
      note="Las cuantías fijas de algunos programas pueden explicar estas diferencias. Se excluyen NIF que empiezan por P, Q, S, R o G."
    >
      {kind === "atipico"
        ? "Comparamos cada ayuda con la mediana de las que concede el mismo organismo al mismo tipo de beneficiario. La mitad de esas ayudas no supera la mediana."
        : kind === "redondo"
          ? "Contamos cuántas ayudas son de 1.000 €, 2.000 €, 3.000 € y así sucesivamente. En estos organismos su proporción supera en más de 20 puntos la del conjunto."
          : "Por ejemplo, 1.200 € y 15.000 € empiezan por 1. La ley de Benford prevé que cerca del 30 % de los importes empiecen por 1 y el 5 % por 9. Medimos la diferencia media entre lo observado y lo previsto para las nueve cifras."}
    </IndicatorIntro>
    <AlertTabs
      label="Tipo de señal estadística"
      items={TABS.map((tab) => ({
        href: `/alertas/estadistica${alertQuery(filters, { tipo: tab.value, page: 1 })}`,
        label: tab.label,
        active: kind === tab.value,
      }))}
    />
    <AlertFilterForm
      action="/alertas/estadistica"
      filters={filters}
      ccaa={ccaa}
      anios={[]}
      organismos={organismos}
      hiddenFields={{ tipo: kind }}
      clearHref={`/alertas/estadistica?tipo=${encodeURIComponent(kind)}`}
    />
    <AlertResultsBar
      total={total}
      shown={shown}
      page={filters.page}
      pageSize={pageSize}
      singular={noun.singular}
      plural={noun.plural}
    />
    {children}
    <AlertPager path="/alertas/estadistica" filters={filters} total={total} pageSize={pageSize} />
  </>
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

  if (loaded.kind === "atipico") {
    const { data } = loaded;
    return (
      <EstadisticaShell
        filters={active}
        kind={kind}
        ccaa={data.ccaa}
        organismos={data.organismos}
        total={data.total}
        shown={data.rows.length}
        pageSize={data.pageSize}
        noun={{ singular: "ayuda", plural: "ayudas" }}
      >
        {data.rows.length === 0 ? (
          <EmptyState>Ningún importe atípico con estos filtros.</EmptyState>
        ) : (
          <ol className="grid gap-4">
            {data.rows.map((row) => (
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
        )}
      </EstadisticaShell>
    );
  }

  if (loaded.kind === "redondo") {
    const { data } = loaded;
    return (
      <EstadisticaShell
        filters={active}
        kind={kind}
        ccaa={data.ccaa}
        organismos={data.organismos}
        total={data.total}
        shown={data.rows.length}
        pageSize={data.pageSize}
        noun={{ singular: "organismo", plural: "organismos" }}
      >
        {data.rows.length === 0 ? (
          <EmptyState>Ningún organismo con estos filtros.</EmptyState>
        ) : (
          <IndicatorTable
            caption="Ayudas en múltiplos de mil euros"
            statisticalSample
            minimum="1000"
            rows={data.rows}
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
        )}
      </EstadisticaShell>
    );
  }

  const { data } = loaded;
  return (
    <EstadisticaShell
      filters={active}
      kind={kind}
      ccaa={data.ccaa}
      organismos={data.organismos}
      total={data.total}
      shown={data.rows.length}
      pageSize={data.pageSize}
      noun={{ singular: "organismo", plural: "organismos" }}
    >
      {data.rows.length === 0 ? (
        <EmptyState>Ningún organismo con estos filtros.</EmptyState>
      ) : (
        <IndicatorTable
          caption="Diferencia respecto a la ley de Benford por organismo"
          statisticalSample
          minimum="1"
          rows={data.rows}
          columns={[
            { label: "Ayudas", render: row => formatNumber(row.n) },
            { label: "Diferencia media por cifra", render: row => `${(row.mad * 100).toLocaleString("es-ES", { maximumFractionDigits: 2 })} puntos porcentuales` },
            { label: "Referencia", render: () => "3 puntos" },
          ]}
        />
      )}
    </EstadisticaShell>
  );
};

export default EstadisticaPage;
