import Link from "@/components/result-link";
import { ArrowUpRight, CalendarDays, Scale } from "lucide-react";
import { AlertDisclosure, alertLinkClass } from "@/components/alert-ui";
import { ExternalLink } from "@/components/facts";
import { formatDate, formatEuroExact, formatNumber } from "@/lib/format";
import { confianzaLabel, referenceGrant, reglaLabel, type SociedadAlert } from "@/lib/registro";

function Timeline({ alert, date }: { alert: SociedadAlert; date: string }) {
  const events = [
    { label: "Constitución", date: alert.fechaConstitucion },
    { label: "Ayuda", date },
    { label: "Cierre publicado", date: alert.fechaDisolucion },
  ].filter(event => event.date).sort((a, b) => a.date.localeCompare(b.date));
  if (events.length < 2) return null;
  return (
    <ol className="mt-4 flex text-xs">
      {events.map(event => (
        <li key={event.label} className="group relative flex-1 text-center first:text-left last:text-right">
          <div aria-hidden className="relative mb-1.5 flex items-center justify-center group-first:justify-start group-last:justify-end">
            <span className="absolute inset-x-0 h-px bg-line-strong" />
            <span className={`relative size-2.5 rounded-full ring-2 ring-elev ${event.label === "Ayuda" ? "bg-flame" : "bg-ink"}`} />
          </div>
          <span className="block font-bold tabular-nums">{formatDate(event.date)}</span>
          <span className="text-muted">{event.label}</span>
        </li>
      ))}
    </ol>
  );
}

function Comparison({ alert }: { alert: SociedadAlert }) {
  const cited = referenceGrant(alert);
  const { capital, ratio, dias } = alert;
  const closing = alert.regla === "disuelta_pronto";
  const untilClose = alert.regla === "nueva_disuelta" && cited && alert.fechaDisolucion
    ? (Date.parse(alert.fechaDisolucion) - Date.parse(cited.fecha)) / 86_400_000 : null;
  const amount = cited?.importe ?? (capital && ratio ? capital * ratio : null);
  const elapsed = dias !== null && dias >= 0 ? `${formatNumber(dias)} ${dias === 1 ? "día" : "días"}` : null;
  const multiple = ratio && ratio > 0 ? formatNumber(Math.round(ratio)) : null;
  return (
    <>
      <p className="flex flex-wrap items-baseline gap-x-2 text-sm font-semibold text-muted">
        <strong className="text-[clamp(1.5rem,2.3vw,2rem)] leading-tight font-[850] tracking-[-.04em] text-ink tabular-nums">
          {multiple ? `${multiple} veces` : elapsed ?? formatEuroExact(alert.importe)}
        </strong>
        {multiple ? "el capital social" : elapsed ? (closing ? "de la ayuda al cierre" : "de la constitución a la ayuda") : "en ayudas"}
      </p>
      <dl className="mt-3 space-y-1 text-sm">
        {capital !== null && (
          <div className="flex flex-wrap items-baseline justify-between gap-x-2">
            <dt>Capital social</dt>
            <dd className="font-bold tabular-nums">{formatEuroExact(capital)}</dd>
          </div>
        )}
        {amount !== null && (
          <div className="flex flex-wrap items-baseline justify-between gap-x-2">
            <dt>Ayuda comparada</dt>
            <dd className="font-bold tabular-nums">
              {cited ? (
                <Link href={`/concesiones/${cited.concesionId}`} className={alertLinkClass}>
                  {formatEuroExact(cited.importe)} <ArrowUpRight size={15} aria-hidden className="inline" />
                </Link>
              ) : formatEuroExact(amount)}
            </dd>
          </div>
        )}
      </dl>
      {cited && <Timeline alert={alert} date={cited.fecha} />}
      {cited && !alert.fechaConstitucion && !alert.fechaDisolucion && (
        <p className="mt-2 text-xs text-muted">Ayuda del {formatDate(cited.fecha)}</p>
      )}
      {untilClose !== null && untilClose >= 0 && (
        <p className="mt-2 text-xs text-muted">{formatNumber(untilClose)} {untilClose === 1 ? "día" : "días"} entre la ayuda y el cierre publicado.</p>
      )}
      {multiple && elapsed && <p className="mt-2 text-xs text-muted">{elapsed} entre la constitución y la ayuda.</p>}
      {dias !== null && dias < 0 && <p className="mt-2 text-xs text-muted">La ayuda figura antes de la constitución. Conviene comprobar si los nombres corresponden a la misma empresa.</p>}
    </>
  );
}

function Grants({ alert }: { alert: SociedadAlert }) {
  const list = alert.items.slice(0, 12);
  if (!list.length) return null;
  return (
    <AlertDisclosure label={alert.items.length > list.length ? "Ver muestra de ayudas" : list.length === 1 ? "Ver concesión" : "Ver ayudas"} count={list.length}>
      <ol className="divide-y divide-line border-t border-line text-sm">
        {list.map(item => (
          <li key={item.concesionId} className="grid items-baseline gap-x-4 gap-y-1 py-3 sm:grid-cols-[6rem_minmax(0,1fr)_auto]">
            <span className="text-muted">{formatDate(item.fecha)}</span>
            <div>{item.titulo || `Concesión ${item.concesionId}`}</div>
            <Link className={`${alertLinkClass} font-bold tabular-nums`} href={`/concesiones/${item.concesionId}`}>
              {formatEuroExact(item.importe)} <ArrowUpRight size={15} aria-hidden className="inline" />
            </Link>
          </li>
        ))}
      </ol>
    </AlertDisclosure>
  );
}

export function SocietyResult({ alert }: { alert: SociedadAlert }) {
  const Icon = alert.regla === "importe_capital" ? Scale : CalendarDays;
  const name = alert.nombre || "Sociedad sin identificar";
  const first = alert.items[0];
  return (
    <article className="rounded-xl border border-line bg-elev wrap-anywhere transition-colors hover:border-line-strong">
      <div className="grid items-center gap-5 p-4 sm:p-6 lg:grid-cols-[minmax(0,1fr)_42%] lg:gap-8">
        <div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-semibold text-muted">
            <span className="inline-flex items-center gap-1.5 font-mono font-bold tracking-wide text-accent uppercase">
              <Icon size={16} aria-hidden /> {reglaLabel(alert.regla)}
            </span>
            <span>{confianzaLabel(alert.confianza)} en el nombre</span>
          </div>
          <h2 className="mt-2.5 text-xl leading-tight font-extrabold sm:text-2xl">
            {alert.beneficiarioId ? (
              <Link href={`/beneficiarios/${alert.beneficiarioId}`} className="hover:text-accent hover:underline">
                {name} <ArrowUpRight aria-hidden size={18} className="inline text-accent" />
              </Link>
            ) : name}
          </h2>
          <p className="mt-1 text-xs text-muted">{[alert.nif, alert.ccaa].filter(Boolean).join(" · ")}</p>
          <p className="mt-3 text-sm leading-snug font-semibold">{alert.organismo}</p>
          {alert.items.length > 1 && (
            <p className="mt-2 text-sm">
              <strong>{formatEuroExact(alert.importe)}</strong> en {formatNumber(alert.items.length)} ayudas
              <span className="text-muted"> · Primera el {formatDate(first.fecha)}</span>
            </p>
          )}
        </div>
        <div className="min-w-0 border-t border-line pt-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-7">
          <Comparison alert={alert} />
        </div>
      </div>
      <footer className="mx-4 flex flex-wrap items-baseline gap-x-6 gap-y-1 border-t border-line py-3 text-sm sm:mx-6">
        {alert.fuenteUrl && <ExternalLink href={alert.fuenteUrl}>Ver anuncio en el BORME</ExternalLink>}
        <Grants alert={alert} />
        <AlertDisclosure label="Por qué aparece aquí">
          <p className="max-w-4xl leading-relaxed text-muted">{alert.motivo}</p>
        </AlertDisclosure>
      </footer>
    </article>
  );
}
