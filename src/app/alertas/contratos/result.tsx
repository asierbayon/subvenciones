import Link from "next/link";
import { ArrowUpRight, CalendarDays, Files, Link2 } from "lucide-react";
import { AlertDisclosure, alertLinkClass } from "@/components/alert-ui";
import { fuenteLabel, gapLabel, nivelLabel } from "@/components/contratos-publicos";
import { ExternalLink } from "@/components/facts";
import { minorContractAmounts } from "@/lib/contract-evidence";
import type { ContratoAlert } from "@/lib/contratos";
import { formatDate, formatEuro, formatEuroExact, formatNumber } from "@/lib/format";

type Props = { alert: ContratoAlert };
const figure = "text-[clamp(1.4rem,2.3vw,2rem)] leading-tight font-[850] tracking-[-.045em] tabular-nums";

function period(start: string, end: string) {
  return start && end && start !== end ? `${formatDate(start)} – ${formatDate(end)}` : formatDate(start || end);
}

function SeriesAmounts({ alert }: Props) {
  const { total, average } = minorContractAmounts(alert.importeConcesiones, alert.nContratos);
  const reference = alert.umbral;
  return (
    <>
      <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <strong className={figure}>{formatEuroExact(total)}</strong>
        <span className="text-sm font-semibold text-muted">en {formatNumber(alert.nContratos)} contratos</span>
      </p>
      <p className="mt-2 text-sm">Media por contrato <strong>{formatEuroExact(average)}</strong></p>
      {reference !== null && reference > 0 && average !== null && (
        <>
          {average >= reference * 0.9 && average <= reference && (
            <div aria-hidden className="mt-3 grid h-3 grid-cols-10 border-r-2 border-ink bg-line">
              <div className="col-span-full row-start-1 border-r-2 border-ink bg-flame"
                style={{ width: `${100 * (average - reference * 0.9) / (reference * 0.1)}%` }} />
              <div className="col-span-full row-start-1 grid grid-cols-10">
                {Array.from({ length: 10 }, (_, index) => <span key={index} className="border-l border-elev" />)}
              </div>
            </div>
          )}
          <div className="mt-1 flex flex-wrap justify-between gap-x-2 text-xs text-muted tabular-nums">
            <span>{formatEuro(reference * 0.9)}</span>
            <span>Referencia <strong className="text-ink">{formatEuro(reference)}</strong></span>
          </div>
          {average < reference && (
            <p className="mt-2 text-sm">La media queda <strong>{formatEuroExact(reference - average)}</strong> por debajo.</p>
          )}
        </>
      )}
    </>
  );
}

function ContractAndGrants({ alert }: Props) {
  return (
    <>
      <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <strong className={figure}>{gapLabel(alert.dias)}</strong>
        <span className="text-sm font-semibold text-muted">{alert.dias ? "de diferencia con la ayuda más cercana" : "que la ayuda más cercana"}</span>
      </p>
      <dl className="mt-3 space-y-3 text-sm">
        <div className="border-l-4 border-flame pl-3">
          <dt className="flex flex-wrap items-baseline justify-between gap-x-3 font-bold">
            Contrato <span className="text-base tabular-nums">{formatEuroExact(alert.importeContrato)}</span>
          </dt>
          <dd className="text-xs leading-relaxed text-muted">
            Anuncio o adjudicación · {formatDate(alert.fechaContrato)} · Base sin verificar
          </dd>
          <dd className="mt-0.5 leading-snug">{alert.organoContrato}</dd>
        </div>
        <div className="border-l-4 border-ink pl-3">
          <dt className="flex flex-wrap items-baseline justify-between gap-x-3 font-bold">
            <span>{formatNumber(alert.nConcesiones)} {alert.nConcesiones === 1 ? "ayuda" : "ayudas"}</span>
            <span className="text-base tabular-nums">{formatEuroExact(alert.importeConcesiones)}</span>
          </dt>
          <dd className="text-xs leading-relaxed text-muted">{period(alert.fechaConcesionMin, alert.fechaConcesionMax)}</dd>
          <dd className="mt-0.5 leading-snug">{alert.organismo}</dd>
        </div>
      </dl>
    </>
  );
}

function Evidence({ alert }: Props) {
  const series = alert.nivel === "menor_umbral";
  const rows = series ? alert.piezas : alert.items;
  if (!rows.length) return null;
  return (
    <AlertDisclosure label={series ? "Ver muestra de contratos" : "Ver muestra de ayudas"} count={rows.length}>
      <ol className="divide-y divide-line border-t border-line text-sm">
        {rows.map((item, index) => {
          const amount = formatEuroExact(item.importe);
          return (
            <li key={index} className="grid items-baseline gap-x-4 gap-y-1 py-3 sm:grid-cols-[6rem_minmax(0,1fr)_auto]">
              <span className="text-muted">{formatDate(item.fecha)}</span>
              <div>
                {item.titulo}
                {"expediente" in item && <span className="block font-mono text-xs text-muted">
                  {item.expediente} {item.lote && `· Lote ${item.lote}`}
                </span>}
              </div>
              <span className="font-bold tabular-nums">
                {"concesionId" in item ? (
                  <Link className={alertLinkClass} prefetch={false} href={`/concesiones/${item.concesionId}`}>{amount} ↗</Link>
                ) : item.url ? (
                  <ExternalLink href={item.url}>{item.importe === null ? "Ver anuncio" : amount}</ExternalLink>
                ) : amount}
              </span>
            </li>
          );
        })}
      </ol>
    </AlertDisclosure>
  );
}

export function ContractResult({ alert }: Props) {
  const series = alert.nivel === "menor_umbral";
  const Icon = series ? Files : Link2;
  const name = alert.nombre || "Adjudicatario sin identificar";
  const procedure = [
    alert.procedimientoNombre, alert.menor && "Contrato menor", alert.emergencia && "Emergencia",
    alert.sinConcurrencia && !alert.menor && "Sin convocatoria abierta",
  ].filter(Boolean);
  return (
    <article className="rounded-xl border border-line bg-elev wrap-anywhere transition-colors hover:border-line-strong">
      <div className="grid items-center gap-5 p-4 sm:p-6 lg:grid-cols-[minmax(0,1fr)_42%] lg:gap-8">
        <div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-semibold text-muted">
            <span className="inline-flex items-center gap-1.5 font-mono font-bold tracking-wide text-accent uppercase">
              <Icon size={16} aria-hidden /> {series ? "Contratos menores" : nivelLabel(alert.nivel)}
            </span>
            {series ? (
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays size={14} aria-hidden /> {period(alert.fechaConcesionMin, alert.fechaContrato)}
              </span>
            ) : <span>{[...new Set(procedure)].join(" · ")}</span>}
          </div>
          <h2 className="mt-2.5 text-xl leading-tight font-extrabold sm:text-2xl">
            {alert.beneficiarioId ? (
              <Link href={`/beneficiarios/${alert.beneficiarioId}`} prefetch={false} className="hover:text-accent hover:underline">
                {name} <ArrowUpRight aria-hidden size={18} className="inline text-accent" />
              </Link>
            ) : name}
          </h2>
          <p className="mt-1 text-xs text-muted">{[alert.nif, alert.ccaa].filter(Boolean).join(" · ")}</p>
          {series ? (
            <p className="mt-3 text-sm leading-snug font-semibold">{alert.organismo}</p>
          ) : (
            <>
              <p className="mt-3 text-sm leading-relaxed">{alert.tituloContrato}</p>
              <p className="mt-2 font-mono text-xs text-muted">
                {[alert.expediente && `Exp. ${alert.expediente}`, alert.lote && `Lote ${alert.lote}`, alert.dir3 && `DIR3 ${alert.dir3}`].filter(Boolean).join(" · ")}
              </p>
            </>
          )}
        </div>
        <div className="min-w-0 border-t border-line pt-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-7">
          {series ? <SeriesAmounts alert={alert} /> : <ContractAndGrants alert={alert} />}
        </div>
      </div>
      <footer className="mx-4 flex flex-wrap items-baseline gap-x-6 gap-y-1 border-t border-line py-3 text-sm sm:mx-6">
        {!series && (alert.url ? (
          <ExternalLink href={alert.url}>Anuncio en la PLACSP ({fuenteLabel(alert.fuente)})</ExternalLink>
        ) : <span className="text-muted">Sin enlace en la PLACSP</span>)}
        <Evidence alert={alert} />
        <AlertDisclosure label="Por qué aparece aquí">
          <p className="max-w-4xl leading-relaxed text-muted">
            {series ? <>El mismo órgano adjudicó estos contratos al mismo proveedor. La puntuación descriptiva de {Math.round(alert.puntuacion)} sobre 100 combina el número de contratos, la repetición de importes y su proximidad a la referencia. Hay que comprobar el tipo de contrato y el tratamiento del IVA en cada expediente.</> : alert.motivo}
          </p>
        </AlertDisclosure>
      </footer>
    </article>
  );
}
