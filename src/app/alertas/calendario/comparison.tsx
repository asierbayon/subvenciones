import Link from "next/link";
import { alertLinkClass } from "@/components/alert-ui";
import type { CalendarioRow } from "@/lib/alerts";
import { formatDate, formatEuro, formatNumber } from "@/lib/format";
import { indicatorGrantHref } from "@/lib/indicators";

const shiftDay = (iso: string, days: number) => {
  const date = new Date(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

const decimal = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 1, useGrouping: "always" });

function Periods({ row }: { row: CalendarioRow }) {
  const december = row.tipo === "diciembre";
  const start = december ? `${row.anio}-01-01` : shiftDay(row.fechaInicio, -45);
  const end = shiftDay(row.fechaInicio, -1);
  const periods = [
    {
      label: december ? "Media mensual de enero a noviembre" : "45 días anteriores",
      from: start, to: end, count: row.referencia,
    },
    {
      label: december ? "Diciembre" : row.tipo === "elecciones" ? "45 días antes de votar" : "45 días desde el cambio",
      from: row.fechaInicio, to: row.fechaFin, count: row.n,
    },
  ];
  return (
    <div className="grid gap-3 sm:grid-cols-2 sm:gap-6">
      {periods.map(({ label, from, to, count }, index) => (
        <div key={label}>
          <div className="flex flex-wrap items-baseline justify-between gap-x-2">
            <p className="text-sm font-semibold">{label}</p>
            <p className="text-xl font-extrabold tabular-nums">{decimal.format(count)} {count === 1 ? "ayuda" : "ayudas"}</p>
          </div>
          <div className="my-1.5 h-2 rounded-sm bg-subtle" aria-hidden="true">
            <div className={index ? "h-full rounded-sm bg-accent" : "h-full rounded-sm bg-muted"} style={{ width: `${100 * count / row.n}%` }} />
          </div>
          <Link
            prefetch={false}
            href={indicatorGrantHref({ organismo: row.organismo, fechaInicio: from, fechaFin: to }, "0,01")}
            className={`text-sm ${alertLinkClass}`}
          >
            Ver ayudas · {formatDate(from)} al {formatDate(to)}
          </Link>
        </div>
      ))}
    </div>
  );
}

function Beneficiaries({ row }: { row: CalendarioRow }) {
  const overlap = row.referencia < 0.01 ? "Menos del 1 %"
    : row.referencia >= 0.2995 ? "Menos del 30 %" : `El ${decimal.format(row.referencia * 100)} %`;
  return (
    <>
      <p className="text-lg">{row.referencia === 0
        ? <strong>Ningún beneficiario recibió ayudas en ambos años.</strong>
        : <><strong>{overlap}</strong> de los beneficiarios recibió ayudas en ambos años.</>}</p>
      <p className="mt-1 text-sm text-muted">En {row.anio}, este organismo concedió ayudas a {formatNumber(row.n)} beneficiarios distintos.</p>
      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
        {[row.anio - 1, row.anio].map((anio) => (
          <Link key={anio} prefetch={false} href={indicatorGrantHref({ organismo: row.organismo, anio }, "0,01")} className={`text-sm ${alertLinkClass}`}>
            Ver ayudas de {anio}
          </Link>
        ))}
      </div>
    </>
  );
}

export function Comparison({ row }: { row: CalendarioRow }) {
  const event = row.etiqueta.charAt(0).toUpperCase() + row.etiqueta.slice(1);
  const electionDay = row.tipo === "elecciones" && !event.includes(String(row.anio))
    ? formatDate(shiftDay(row.fechaFin, 1)) : null;
  return (
    <article className="rounded-xl border border-line bg-elev p-4 sm:p-5">
      <p className="mb-1 text-sm font-semibold text-accent">{event}{electionDay && ` · ${electionDay}`}</p>
      <h2 className="text-lg leading-tight font-bold sm:text-xl">{row.organismo}</h2>
      <p className="mt-1 text-sm text-muted">{row.ccaa}</p>
      <div className="mt-4">
        {row.tipo === "reemplazo" ? <Beneficiaries row={row} /> : (
          <>
            <Periods row={row} />
            <p className="mt-3 border-t border-line pt-3 text-sm">
              {row.tipo === "diciembre" ? (
                <>En diciembre concedió <strong>{decimal.format(row.n / row.referencia)} veces la media mensual</strong>, por un total de {formatEuro(row.importe)}.</>
              ) : (
                <><strong>{formatNumber(row.n - row.referencia)} ayudas más</strong> que en los 45 días anteriores. En el segundo periodo concedió {formatEuro(row.importe)}.</>
              )}
            </p>
          </>
        )}
      </div>
    </article>
  );
}
