import { indicatorGrantHref } from "@/lib/indicators";
import Link from "@/components/result-link";
import { IndicatorIntro, IndicatorUnavailable, type MethodologyItem } from "@/components/alert-banner";
import { AlertFilterForm, AlertPager } from "@/components/alert-filters";
import {
  AlertCard,
  AlertMetaRow,
  AlertResultsBar,
  AlertTabs,
  alertLinkClass,
} from "@/components/alert-ui";
import { EmptyState, SetupNeeded } from "@/components/setup-needed";
import { Badge } from "@/components/ui/badge";
import { alertQuery, listConcentracion, listRecurrentes, parseAlertFilters, type AlertSearch } from "@/lib/alerts";
import { DatabaseMissingError, guard } from "@/lib/db";
import { formatEuro, formatNumber } from "@/lib/format";
import { listingMetadata } from "@/lib/seo";

export const generateMetadata = ({ searchParams }: { searchParams: Promise<AlertSearch> }) =>
  listingMetadata(
    "/alertas/concentracion",
    "Concentración de subvenciones por organismo",
    "Consulta qué porcentaje del importe concedido recibe el mayor beneficiario de cada organismo y qué entidades repiten en distintos años.",
    searchParams,
  );

const METHODOLOGY: MethodologyItem[] = [
  {
    label: "Índice HHI (0 a 1)",
    text: "Sumamos los cuadrados de las proporciones del dinero que recibe cada beneficiario. Cuanto más se acerca a 1, más se concentra el reparto.",
  },
  {
    label: "Umbral marcado",
    text: "Organismos con al menos 20 concesiones y 4 beneficiarios donde el HHI llega a 0,25 o el mayor beneficiario recibe al menos el 50 % del importe.",
  },
  {
    label: "Beneficiarios que repiten",
    text: "Seleccionamos por NIF y nombre a entidades que suman al menos un millón de euros del mismo organismo en cuatro o más años. Su titularidad puede ser pública o privada.",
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
        title={showRepeticion ? "¿Quién recibe ayudas del mismo organismo año tras año?" : "¿Cuánto dinero se lleva el mayor beneficiario?"}
        methodology={METHODOLOGY}
        note={showRepeticion ? "Los años con ayudas pueden ser discontinuos." : "Algunos programas se dirigen a pocas entidades. Consulta las ayudas para ver su finalidad."}
      >
        {showRepeticion
          ? "Estos beneficiarios suman al menos un millón de euros en ayudas del mismo organismo en cuatro años distintos o más."
          : "Comparamos lo que recibe una sola entidad con lo que se reparten todas las demás. Primero aparecen los organismos donde más se concentra el dinero."}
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
            <EmptyState title="Ningún organismo coincide">
              Prueba con otro territorio o con el inicio del nombre del organismo.
            </EmptyState>
          ) : (
            <ol className="divide-y divide-line rounded-xl border border-line bg-elev">
              {loaded.concentracion.rows.map((row) => (
                <li key={row.id} className="grid gap-4 p-4 sm:p-5 lg:grid-cols-2 lg:gap-10">
                  <div>
                    <h2 className="text-lg leading-tight font-bold">{row.organismo}</h2>
                    <p className="my-1 text-sm text-muted">{row.ccaa} · {row.anio || "Todos los años"}</p>
                    <p className="mt-2">
                      <strong>{formatEuro(row.importe)}</strong> en {formatNumber(row.n)} ayudas a {formatNumber(row.nBeneficiarios)} beneficiarios
                    </p>
                    <Link prefetch={false} href={indicatorGrantHref(row, "0,01")} className={`mt-2 inline-block text-sm ${alertLinkClass}`}>
                      Ver ayudas y beneficiarios
                    </Link>
                  </div>
                  <div className="text-sm">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                      <span>Mayor beneficiario</span>
                      <strong className="text-lg tabular-nums">{formatEuro(row.importe * row.top1)} · {percent(row.top1)}</strong>
                    </div>
                    <div className="my-2 h-3 overflow-hidden rounded-sm bg-subtle" aria-hidden="true">
                      <div className="h-full bg-accent" style={{ width: `${100 * row.top1}%` }} />
                    </div>
                    <div className="flex flex-wrap justify-between gap-x-2">
                      <span>{row.nBeneficiarios === 1 ? "Resto" : row.nBeneficiarios === 2 ? "Otro beneficiario" : `Otros ${formatNumber(row.nBeneficiarios - 1)} beneficiarios`}</span>
                      <span className="tabular-nums">{formatEuro(row.importe * (1 - row.top1))} · {percent(1 - row.top1)}</span>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-2 text-muted">
                      {row.alerta && <Badge tone="terra">Reparto concentrado</Badge>}
                      <details className="open:basis-full">
                        <summary className="cursor-pointer font-medium text-accent hover:underline">Ver concentración del reparto</summary>
                        {row.nBeneficiarios >= 5 && <p>Los cinco mayores beneficiarios juntos reciben el {percent(row.top5)}.</p>}
                        <p>Índice HHI de {row.hhi.toLocaleString("es-ES", { maximumFractionDigits: 3 })} sobre 1.</p>
                      </details>
                    </div>
                  </div>
                </li>
              ))}
            </ol>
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
            <EmptyState title="Sin beneficiarios recurrentes">
              Cambia de año o consulta el reparto por organismo.
            </EmptyState>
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
                    <p className="mb-2 text-sm font-semibold">Años en los que recibió ayudas de este organismo</p>
                    <ul className="flex flex-wrap gap-2">
                      {row.anios.map((year) => <li className="rounded-md bg-subtle px-2 py-1 text-sm tabular-nums" key={year}>{year}</li>)}
                    </ul>
                    <p className="mt-2 text-sm text-muted">Media por año con ayudas · {formatEuro(row.importe / row.nAnios)}</p>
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
