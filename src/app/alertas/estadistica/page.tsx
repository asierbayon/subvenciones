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
    text: "Superan en 3,5 desviaciones el logaritmo del importe dentro de su organismo y tipo de beneficiario (grupos de al menos 40 ayudas).",
  },
  {
    label: "Cifras redondas",
    text: "Comparamos ayudas de al menos 1.000 €. Mostramos organismos con 80 o más de estas ayudas cuya cuota de múltiplos de 1.000 € supera en más de 20 puntos la media global.",
  },
  {
    label: "Primer dígito",
    text: "Cuanto mayor es la desviación media absoluta (MAD), más se aleja el primer dígito de lo esperado. Incluimos valores superiores a 0,030 con al menos 500 ayudas desde 1 € y un máximo de al menos 100 veces el mínimo.",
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
      methodology={METHODOLOGY}
      note="Las tres comparaciones excluyen los NIF que empiezan por P, Q, S, R o G. Las cantidades fijas de algunos programas pueden explicar estas diferencias."
    >
      {kind === "atipico"
        ? "Estas ayudas son mucho más altas que las que suele dar el mismo organismo a beneficiarios del mismo tipo."
        : kind === "redondo"
          ? "Comparamos el porcentaje de ayudas en múltiplos de 1.000 € de cada organismo con el del conjunto."
          : "Comparamos la frecuencia del primer dígito de los importes con la que predice la ley de Benford."}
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
                      <Link href={`/concesiones/${row.concesionId}`} className={alertLinkClass}>Ver ayuda</Link>
                      <AlertDisclosure label="Ver cálculo">
                        <p className="max-w-xl text-muted">
                          Usamos la mediana como importe habitual. La mitad de las ayudas del grupo no supera esa cifra.
                          La desviación de esta ayuda es de {row.zeta.toLocaleString("es-ES", { maximumFractionDigits: 1 })} (z).
                        </p>
                      </AlertDisclosure>
                    </div>
                  }
                >
                  <p className="text-sm">
                    El importe habitual entre las {formatNumber(row.nGrupo)} ayudas del grupo es de <strong>{formatEuro(row.mediana)}</strong>.
                  </p>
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
              { label: "Ayudas", render: row => formatNumber(row.n) },
              {
                label: "Múltiplos de 1.000 €",
                render: row => <InlinePercentBar ratio={row.cuota} label={`${(row.cuota * 100).toLocaleString("es-ES", { maximumFractionDigits: 1 })} %`} />,
              },
              { label: "Media general", render: row => `${(row.cuotaGlobal * 100).toLocaleString("es-ES", { maximumFractionDigits: 1 })} %` },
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
            { label: "Desviación media (MAD)", render: row => row.mad.toLocaleString("es-ES", { maximumFractionDigits: 4 }) },
          ]}
        />
      )}
    </EstadisticaShell>
  );
};

export default EstadisticaPage;
