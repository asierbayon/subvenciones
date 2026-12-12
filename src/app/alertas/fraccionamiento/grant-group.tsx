import Link from "next/link";
import { ArrowUpRight, CalendarDays, ChartNoAxesColumn, Sigma } from "lucide-react";
import { AlertDisclosure } from "@/components/alert-ui";
import type { FraccionAlert } from "@/lib/alerts";
import { formatDate, formatEuro, formatEuroExact, formatNumber } from "@/lib/format";

const link = "font-bold text-accent underline decoration-accent/30 underline-offset-4 hover:decoration-accent";

function Comparison({ alert }: { alert: FraccionAlert }) {
  const { items, umbral, importeSuma } = alert;
  if (!items.length || !umbral) return null;

  if (alert.regla === "suma") {
    return (
      <div>
        <p className="text-sm">
          La suma queda a <strong>{formatEuroExact(umbral - importeSuma)}</strong> de {formatEuro(umbral)}.
        </p>
        <div aria-hidden className="mt-3 flex h-5 overflow-hidden border-r-2 border-ink bg-line">
          {items.map(item => (
            <span key={item.concesionId} className="border-r border-elev bg-flame even:bg-ink last:border-0"
              style={{ width: `${100 * item.importe / umbral}%` }} />
          ))}
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold tabular-nums">
          {items.map((item, index) => (
            <span key={item.concesionId}>
              {index > 0 && <span className="mr-2 text-muted">+</span>}
              <Link prefetch={false} className={link} href={`/concesiones/${item.concesionId}`}>{formatEuroExact(item.importe)}</Link>
            </span>
          ))}
        </div>
      </div>
    );
  }

  const amounts = items.map(item => item.importe);
  const min = Math.min(...amounts);
  const max = Math.max(...amounts);
  const start = umbral * 0.9;
  // Stack nearby marks without changing their position on the amount axis.
  const levels: number[] = [];
  const marks = amounts.toSorted((a, b) => a - b).map(amount => {
    const x = 100 * (amount - start) / (umbral - start);
    const free = levels.findIndex(last => x - last >= 3.5);
    const level = free < 0 ? levels.length : free;
    levels[level] = x;
    return { amount, x, level };
  });
  const step = Math.min(9, 64 / levels.length);
  return (
    <div>
      <p className="text-sm">
        {min === max ? <>Cada ayuda asciende a <strong>{formatEuroExact(min)}</strong>.</> :
          <>Entre <strong>{formatEuroExact(min)}</strong> y <strong>{formatEuroExact(max)}</strong> por ayuda.</>}
      </p>
      <div aria-hidden className="mt-2">
        <div className="relative mx-1 min-h-7 border-x border-ink" style={{ height: levels.length * step + 4 }}>
          <div className="absolute inset-x-0 bottom-1 h-px bg-line-strong" />
          <div className="absolute left-1/2 h-full border-l border-dashed border-line-strong" />
          {marks.map(({ amount, x, level }, index) => (
            <span key={index} title={formatEuroExact(amount)}
              className="absolute size-2 -translate-x-1/2 rounded-full border border-accent bg-flame"
              style={{ left: `${x}%`, bottom: step * level }} />
          ))}
        </div>
        <div className="mt-1 flex justify-between text-xs text-muted tabular-nums">
          <span>{formatEuro(start)}</span><span>{formatEuro((start + umbral) / 2)}</span><span>{formatEuro(umbral)}</span>
        </div>
      </div>
    </div>
  );
}

function Records({ items }: Pick<FraccionAlert, "items">) {
  const title = items[0]?.titulo;
  return (
    <AlertDisclosure label="Ver fechas y expedientes" count={items.length}>
      {title && <p className="mb-3 max-w-4xl text-sm leading-relaxed text-muted">{title}</p>}
      <ol className="divide-y divide-line border-t border-line text-sm">
        {items.map(item => (
          <li key={item.concesionId} className="py-3">
            <Link href={`/concesiones/${item.concesionId}`} prefetch={false}
              className="flex flex-wrap items-center gap-x-5 gap-y-1 hover:text-accent">
              <span className="w-24 text-muted">{formatDate(item.fecha)}</span>
              <span className={link}>Concesión {item.concesionId}</span>
              <span className="ml-auto inline-flex items-center gap-2 font-bold tabular-nums">
                {formatEuroExact(item.importe)} <ArrowUpRight size={15} aria-hidden className="text-accent" />
              </span>
            </Link>
            {item.titulo && item.titulo !== title && <p className="mt-1 text-muted">{item.titulo}</p>}
          </li>
        ))}
      </ol>
    </AlertDisclosure>
  );
}

export function GrantGroup({ alert }: { alert: FraccionAlert }) {
  const sum = alert.regla === "suma";
  const Icon = sum ? Sigma : ChartNoAxesColumn;
  const call = alert.items[0]?.codigoBdns;
  const name = alert.nombre || "Beneficiario sin identificar";
  return (
    <article className="min-w-0 rounded-xl border border-line bg-elev wrap-anywhere transition-colors hover:border-line-strong">
      <div className="grid items-center gap-5 p-4 sm:p-6 lg:grid-cols-[minmax(0,1fr)_42%] lg:gap-8">
        <div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-semibold text-muted">
            <span className="inline-flex items-center gap-1.5 font-mono font-bold tracking-wide text-accent uppercase">
              <Icon size={16} aria-hidden /> {sum ? "La suma" : "Cada ayuda"}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays size={14} aria-hidden /> {formatDate(alert.fechaInicio)}
              {alert.fechaInicio !== alert.fechaFin && ` – ${formatDate(alert.fechaFin)}`}
            </span>
          </div>
          <h2 className="mt-2.5 text-xl leading-tight font-extrabold sm:text-2xl">
            {alert.beneficiarioId ? (
              <Link href={`/beneficiarios/${alert.beneficiarioId}`} prefetch={false} className="hover:text-accent hover:underline">
                {name} <ArrowUpRight aria-hidden size={18} className="inline text-accent" />
              </Link>
            ) : name}
          </h2>
          <p className="mt-2 text-sm leading-snug font-semibold">{alert.organismo}</p>
          <p className="mt-1 text-xs text-muted">{[alert.ccaa, alert.nif].filter(Boolean).join(" · ")}</p>
        </div>
        <div className="min-w-0 border-t border-line pt-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-7">
          <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="text-[clamp(1.4rem,2.3vw,2rem)] leading-tight font-[850] tracking-[-.045em] tabular-nums">
              {formatEuroExact(alert.importeSuma)}
            </span>
            <span className="text-sm font-semibold text-muted">en {formatNumber(alert.n)} ayudas</span>
          </p>
          <div className="mt-2"><Comparison alert={alert} /></div>
        </div>
      </div>
      <footer className="mx-4 flex flex-wrap items-baseline gap-x-6 gap-y-1 border-t border-line py-3 sm:mx-6">
        {call && (
          <Link href={`/convocatorias/${encodeURIComponent(call)}`} prefetch={false} className={`text-sm ${link}`}>
            Ver convocatoria {call}
          </Link>
        )}
        {alert.items.length > 0 && <Records items={alert.items} />}
        <AlertDisclosure label="Por qué aparece aquí">
          <p className="max-w-4xl text-sm leading-relaxed text-muted">
            {alert.motivo} Puntuación descriptiva de {Math.round(alert.puntuacion)} sobre 100.
            {alert.medianaOrganismo > 0 && ` El 75 % de las ayudas a privados de este organismo no supera los ${formatEuro(alert.medianaOrganismo)}.`}
          </p>
        </AlertDisclosure>
      </footer>
    </article>
  );
}
