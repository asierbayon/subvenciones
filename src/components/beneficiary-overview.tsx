import Link from "next/link";
import { ArrowDown, ArrowLeft, Building2, CalendarDays, ChevronDown, Table2 } from "lucide-react";
import { CopyLink } from "@/components/copy-link";
import { formatDate, formatEuroExact, formatNumber } from "@/lib/format";
import type { getBeneficiario } from "@/lib/queries";

export type BeneficiaryProfile = NonNullable<Awaited<ReturnType<typeof getBeneficiario>>>;

const compactNumber = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 2 });

const AnnualAmounts = ({ years, endDate }: { years: BeneficiaryProfile["years"]; endDate: string | null }) => {
  const peak = Math.max(0, ...years.map((year) => year.importe));
  const unit = peak >= 1_000_000 ? 1_000_000 : peak >= 1_000 ? 1_000 : 1;
  const label = (amount: number) => {
    const value = amount / unit;
    if (value > 0 && value < 0.01) return "<0,01";
    return Math.abs(value) >= 10 ? formatNumber(value) : compactNumber.format(value);
  };
  const partial = endDate && !endDate.endsWith("-12-31") ? Number(endDate.slice(0, 4)) : null;
  const range = years.length > 1 ? `${years[0].anio}–${years.at(-1)?.anio}` : years[0]?.anio;

  return (
    <figure className="min-w-0 p-4 sm:px-7 sm:py-6">
      <figcaption className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xl font-extrabold tracking-tight">Importe por año</span>
        {range && (
          <span className="flex items-center gap-2 text-sm font-semibold text-muted">
            <CalendarDays size={15} aria-hidden /> {range}
          </span>
        )}
      </figcaption>
      <p className="mt-1 text-xs text-muted">
        Todos los instrumentos · {unit === 1_000_000 ? "Millones de euros" : unit === 1_000 ? "Miles de euros" : "Euros"}
      </p>
      {peak > 0 ? (
        <div className="mt-4 flex gap-0.5 overflow-x-auto sm:gap-2">
          {years.map(({ anio, importe, n }) => (
            <div key={anio} className="group @container min-w-[25px] flex-1 text-center tabular-nums"
              title={`${anio} · ${formatEuroExact(importe)} · ${formatNumber(n)} ${n === 1 ? "concesión" : "concesiones"}`}>
              <div className="flex h-32 items-end justify-center border-b border-ink bg-[repeating-linear-gradient(to_top,transparent_0,transparent_calc(25%_-_1px),var(--line)_25%)] sm:h-40">
                <div className="relative w-3/4 max-w-16 bg-flame transition-colors group-hover:bg-ink"
                  style={{ height: `${Math.max(0, importe / peak) * 83}%` }}>
                  <span className="absolute bottom-full left-1/2 -translate-x-1/2 pb-1 text-[10px] font-bold whitespace-nowrap @min-[2.5rem]:text-xs">
                    {label(importe)}
                  </span>
                </div>
              </div>
              <div className="relative mt-2 text-[10px] font-bold @min-[2.5rem]:text-xs">
                {anio}{anio === partial && <sup>*</sup>}
              </div>
            </div>
          ))}
        </div>
      ) : <p className="my-6 text-sm text-muted">Sin importes positivos en este periodo.</p>}
      {partial && years.some(({ anio }) => anio === partial) && (
        <p className="mt-2 text-xs text-muted">* Datos hasta el {formatDate(endDate)}.</p>
      )}
      {years.length > 0 && (
        <details className="group mt-3">
          <summary className="flex w-fit cursor-pointer items-center gap-2 text-xs font-bold text-accent hover:underline">
            <Table2 size={15} aria-hidden /> Ver tabla de datos
            <ChevronDown size={14} aria-hidden className="group-open:rotate-180" />
          </summary>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-right text-sm tabular-nums">
              <thead className="text-xs text-muted">
                <tr><th scope="col" className="text-left">Año</th><th scope="col">Concesiones</th><th scope="col">Importe</th></tr>
              </thead>
              <tbody>
                {years.map((year) => (
                  <tr key={year.anio} className="border-t border-line">
                    <th scope="row" className="py-2 text-left">{year.anio}</th>
                    <td className="px-2">{formatNumber(year.n)}</td>
                    <td>{formatEuroExact(year.importe)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </figure>
  );
};

export const BeneficiaryOverview = ({ profile, endDate }: { profile: BeneficiaryProfile; endDate: string | null }) => {
  const { beneficiario: row, years } = profile;
  const others = row.nConcesiones - row.nSubvencion - row.nGarantia;
  const total = formatEuroExact(row.importeTotal);
  const onlyGrants = row.nConcesiones > 0 && row.nConcesiones === row.nSubvencion;

  return (
    <>
      <header>
        <div className="flex flex-wrap items-center gap-3">
          <Link href="/beneficiarios" className="inline-flex items-center gap-2 text-sm font-bold text-accent hover:underline">
            <ArrowLeft aria-hidden size={16} /> Beneficiarios
          </Link>
          <span className="grow border-t border-line-strong" />
          <CopyLink />
        </div>
        <h1 className="mt-4 text-[clamp(2rem,4.3vw,3.6rem)] leading-[1.04] font-[850] tracking-[-.055em] text-balance">
          {row.nombre}
        </h1>
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted">
          {row.nif && <span className="font-mono font-bold text-ink">NIF {row.nif}</span>}
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <Building2 size={16} aria-hidden />
            <strong className="text-ink">{row.tipo}</strong>
            {row.nif ? "(según el NIF)" : "verifiedForeign" in row && row.verifiedForeign
              ? "Concesiones agrupadas por identificador de la BDNS" : "Sin identificador fiscal en el volcado"}
          </span>
        </div>
      </header>
      <section aria-label="Resumen de concesiones" className="mt-6 grid overflow-hidden rounded-xl border border-ink bg-elev lg:grid-cols-[39%_1fr]">
        <div className="@container flex min-w-0 flex-col items-start justify-center bg-[#1c1b17] p-5 text-[#fff9e9] sm:p-8 dark:bg-subtle">
          <h2 className="flex items-center gap-2 font-mono text-xs font-bold tracking-widest uppercase">
            <span className="size-2.5 -rotate-10 bg-flame" /> Importe total
          </h2>
          <p className="mt-3 font-poster leading-tight wrap-anywhere" style={{ fontSize: `min(4rem, ${Math.min(16, 188 / total.length)}cqw)` }}>
            {total}
          </p>
          <p className="mt-2 font-semibold">
            {formatNumber(row.nConcesiones)} {onlyGrants
              ? row.nConcesiones === 1 ? "subvención dineraria" : "subvenciones dinerarias"
              : row.nConcesiones === 1 ? "concesión registrada" : "concesiones registradas"}
          </p>
          {!onlyGrants && row.nConcesiones > 0 && (
            <ul className="mt-3 w-full space-y-1 border-t border-white/25 pt-3 text-sm tabular-nums">
              <li>{formatNumber(row.nSubvencion)} {row.nSubvencion === 1 ? "subvención dineraria" : "subvenciones dinerarias"} · {formatEuroExact(row.importeSubvencion)}</li>
              {row.nGarantia > 0 && <li>{formatNumber(row.nGarantia)} {row.nGarantia === 1 ? "garantía" : "garantías"} · {formatEuroExact(row.importeGarantia)}</li>}
              {others > 0 && <li>Otros instrumentos · {formatNumber(others)}</li>}
            </ul>
          )}
          {row.nGarantia > 0 && <p className="mt-2 text-xs">El total incluye garantías por su valor nominal. Estas garantías no son pagos.</p>}
          <a href="#concesiones" className="mt-6 inline-flex items-center gap-3 rounded-lg bg-[#ff6936] px-4 py-3 text-sm font-bold text-[#171612] hover:bg-[#ff895e]">
            Ver concesiones <ArrowDown aria-hidden size={16} />
          </a>
        </div>
        <AnnualAmounts years={years} endDate={endDate} />
      </section>
    </>
  );
};
