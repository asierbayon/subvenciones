import Link from "next/link";
import { ArrowRight, ArrowUpRight, CalendarDays } from "lucide-react";
import { AlertDisclosure } from "@/components/alert-ui";
import type { listOutliers, listRedondo } from "@/lib/alerts";
import { formatDate, formatEuroExact, formatNumber } from "@/lib/format";
import { indicatorGrantHref } from "@/lib/indicators";

type Grant = Awaited<ReturnType<typeof listOutliers>>["rows"][number];
type Agency = Awaited<ReturnType<typeof listRedondo>>["rows"][number];

const decimal = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 2, useGrouping: "always" });
const percent = new Intl.NumberFormat("es-ES", { style: "percent", maximumFractionDigits: 1 });

export function HighGrant({ row }: { row: Grant }) {
  const multiple = row.mediana > 0 ? row.importe / row.mediana : null;
  const name = row.nombre || "Beneficiario sin identificar";
  return (
    <article className="rounded-xl border border-line bg-elev wrap-anywhere transition-colors hover:border-line-strong">
      <div className="grid items-center gap-5 p-4 sm:p-6 lg:grid-cols-[minmax(0,1fr)_42%] lg:gap-8">
        <div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold text-muted">
            {row.fecha && (
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays size={14} aria-hidden className="text-accent" /> {formatDate(row.fecha)}
              </span>
            )}
            <span>{row.tipo}</span>
            {row.nif && <span className="font-mono">{row.nif}</span>}
          </div>
          <h2 className="mt-2.5 text-xl leading-tight font-extrabold sm:text-2xl">
            {row.beneficiarioId ? (
              <Link href={`/beneficiarios/${row.beneficiarioId}`} prefetch={false} className="hover:text-accent hover:underline">
                {name} <ArrowUpRight aria-hidden size={18} className="inline text-accent" />
              </Link>
            ) : name}
          </h2>
          <p className="mt-2 text-sm leading-snug font-semibold">{row.organismo}</p>
          <p className="mt-1 text-xs text-muted">{row.ccaa}</p>
        </div>
        <div className="min-w-0 border-t border-line pt-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-7">
          <p className="text-xs font-semibold text-muted">Ayuda concedida</p>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <p className="text-[clamp(1.45rem,2.3vw,2rem)] leading-tight font-[850] tracking-[-.045em] tabular-nums">
              {formatEuroExact(row.importe)}
            </p>
            {multiple !== null && (
              <p className="rounded-md bg-accent-soft px-2 py-1 text-xs font-bold text-accent-strong">
                {decimal.format(multiple)} veces la mediana
              </p>
            )}
          </div>
          <dl className="mt-3 grid gap-1.5 text-sm">
            <div className="flex flex-wrap justify-between gap-x-2">
              <dt className="text-muted">Mediana de {formatNumber(row.nGrupo)} ayudas</dt>
              <dd className="font-semibold tabular-nums">{formatEuroExact(row.mediana)}</dd>
            </div>
            <div className="flex flex-wrap justify-between gap-x-2">
              <dt className="text-muted">Diferencia</dt>
              <dd className="font-bold text-accent tabular-nums">+{formatEuroExact(row.importe - row.mediana)}</dd>
            </div>
          </dl>
        </div>
      </div>
      <footer className="mx-4 flex flex-wrap items-center gap-x-6 gap-y-1 border-t border-line py-3 text-sm sm:mx-6 [&_summary]:flex-row-reverse">
        <Link href={`/concesiones/${row.concesionId}`} prefetch={false} className="inline-flex items-center gap-2 py-1 font-bold text-accent hover:underline">
          Ver concesión y convocatoria <ArrowRight size={15} aria-hidden />
        </Link>
        <AlertDisclosure label="Ver cálculo">
          <p className="max-w-3xl leading-relaxed text-muted">
            {multiple !== null && <>Dividimos {formatEuroExact(row.importe)} entre {formatEuroExact(row.mediana)} para comparar la ayuda con la mediana. </>}
            El orden depende de la desviación del logaritmo del importe respecto a la media del grupo.
            En esta ayuda es de <strong className="text-ink">{decimal.format(row.zeta)} desviaciones típicas</strong>.
            El indicador incluye ayudas a partir de 3,5.
          </p>
        </AlertDisclosure>
      </footer>
    </article>
  );
}

function RoundShare({ row }: { row: Agency }) {
  const difference = (row.cuota - row.cuotaGlobal) * 100;
  return (
    <div className="space-y-2 text-sm tabular-nums">
      <div className="flex flex-wrap items-baseline justify-between gap-x-2">
        <p><strong>{formatNumber(Math.round(row.cuota * row.n))} de {formatNumber(row.n)}</strong> ayudas</p>
        <strong className="text-accent">+{decimal.format(difference)} puntos</strong>
      </div>
      {[
        { label: "Organismo", value: row.cuota, color: "bg-flame" },
        { label: "Conjunto", value: row.cuotaGlobal, color: "bg-ink" },
      ].map(({ label, value, color }) => (
        <div key={label} className="grid grid-cols-[5rem_1fr_4rem] items-center gap-2">
          <span className="text-xs text-muted">{label}</span>
          <div aria-hidden className="h-2.5 bg-subtle">
            <div className={`h-full ${color}`} style={{ width: `${100 * value}%` }} />
          </div>
          <span className="text-right font-bold">{percent.format(value)}</span>
        </div>
      ))}
    </div>
  );
}

function DigitDifference({ row }: { row: Agency }) {
  const points = row.mad * 100;
  // The absolute differences of two distributions sum to at most 200 points.
  const scale = 200 / 9;
  return (
    <div className="text-sm tabular-nums">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p>{formatNumber(row.n)} ayudas</p>
        <strong className="text-accent">{points.toLocaleString("es-ES", { maximumFractionDigits: points < 3.01 ? 3 : 2 })} puntos de diferencia</strong>
      </div>
      <div aria-hidden className="relative mt-3 h-3 bg-subtle">
        <div className="h-full bg-flame" style={{ width: `${100 * points / scale}%` }} />
        <span className="absolute -inset-y-1 border-l-2 border-ink" style={{ left: `${300 / scale}%` }} />
      </div>
    </div>
  );
}

export function AgencyResults({ kind, rows }: { kind: "benford" | "redondo"; rows: Agency[] }) {
  const round = kind === "redondo";
  return (
    <section aria-label={round ? "Ayudas en múltiplos de mil euros" : "Diferencia media respecto a Benford"}>
      {!round && (
        <p className="mb-3 flex items-center gap-2 text-xs text-muted">
          <span aria-hidden className="h-4 border-l-2 border-ink" /> La marca negra señala el umbral de 3 puntos porcentuales.
        </p>
      )}
      <div className="hidden grid-cols-[minmax(0,1fr)_42%] gap-8 rounded-t-lg bg-ink px-6 py-3 text-sm font-bold text-paper lg:grid">
        <span>Organismo</span>
        <span>{round ? "Ayudas en múltiplos de 1.000 €" : "Diferencia media por primer dígito"}</span>
      </div>
      <ol className="divide-y divide-line border-y border-ink lg:border-t-0">
        {rows.map(row => (
          <li key={row.id}>
            <Link href={indicatorGrantHref(row, round ? "1000" : "1", true)} prefetch={false}
              className="group grid items-center gap-4 py-5 hover:bg-highlight/60 sm:px-6 lg:grid-cols-[minmax(0,1fr)_42%] lg:gap-8">
              <div className="min-w-0 wrap-anywhere">
                <h2 className="text-base leading-snug font-extrabold group-hover:text-accent sm:text-lg">
                  {row.organismo}
                </h2>
                <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
                  {row.ccaa}
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-accent group-hover:underline">
                    Ver ayudas <ArrowRight size={14} aria-hidden />
                  </span>
                </p>
              </div>
              {round ? <RoundShare row={row} /> : <DigitDifference row={row} />}
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
