import Link from "@/components/result-link";
import { ArrowDown, ArrowLeft, ArrowUpRight, CalendarDays, Landmark } from "lucide-react";
import { CopyLink } from "@/components/copy-link";
import type { getAuthority } from "@/lib/authority";
import { formatDate, formatEuro, formatEuroExact, formatNumber } from "@/lib/format";
import { authorityLabel } from "../shared";

export type Profile = Extract<Awaited<ReturnType<typeof getAuthority>>, { missing: false }>;

const percent = new Intl.NumberFormat("es-ES", { style: "percent", maximumFractionDigits: 1 });

function Recipients({ authority, top }: Profile) {
  const peak = top[0].amount;
  return (
    <div className="min-w-0 p-5 sm:p-7">
      <h2 className="text-2xl font-extrabold leading-tight tracking-tight">Principales beneficiarios</h2>
      <p className="mt-1 text-sm text-muted">Las barras comparan los importes. El porcentaje indica la parte del total de subvenciones.</p>
      <ol className="mt-3 divide-y divide-line">
        {top.map(row => {
          const share = authority.cash > 0 ? row.amount / authority.cash : null;
          return (
            <li key={row.id}>
              <Link href={`/beneficiarios/${row.id}`}
                className="group grid items-baseline gap-x-4 gap-y-1.5 py-3 text-sm sm:grid-cols-[minmax(0,1fr)_auto_auto]">
                <span className="font-bold wrap-anywhere group-hover:text-accent group-hover:underline">
                  {row.name || "Entidad sin nombre"} <ArrowUpRight size={14} aria-hidden className="inline text-accent" />
                </span>
                <span className="flex items-baseline justify-between gap-2 font-bold tabular-nums sm:contents">
                  <span>{formatEuro(row.amount)}</span>
                  <span className="w-16 text-right text-accent">
                    {share === null ? "—" : share > 0 && share < 0.001 ? "<0,1 %" : percent.format(share)}
                  </span>
                </span>
                {peak > 0 && (
                  <span aria-hidden className="col-span-full h-1.5">
                    <span className="block h-full bg-flame group-hover:bg-accent" style={{ width: `${100 * Math.max(0, row.amount) / peak}%` }} />
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ol>
      <p className="mt-1 text-xs leading-relaxed text-muted">
        Hasta cinco entidades con identificador de persona jurídica. La concentración por sí sola no demuestra irregularidades.
      </p>
    </div>
  );
}

export function Overview(data: Profile) {
  const { authority: row, top } = data;
  const { name, context } = authorityLabel(row);
  const onlyCalls = !row.grants && row.calls > 0;
  const showGuarantees = !row.cashCount && row.guaranteeCount > 0;
  const headline = onlyCalls ? "Convocatorias" : showGuarantees ? "Garantías · valor nominal" :
    row.cashCount ? "Subvenciones concedidas" : "Otros instrumentos";
  const total = onlyCalls ? formatNumber(row.calls) : showGuarantees ? formatEuroExact(row.guarantee) :
    row.cashCount ? formatEuroExact(row.cash) : formatNumber(row.otherCount);
  const subtitle = onlyCalls ? "Sin concesiones registradas" : showGuarantees ?
    `${formatNumber(row.guaranteeCount)} ${row.guaranteeCount === 1 ? "garantía" : "garantías"} · Sin subvenciones dinerarias` :
    row.cashCount ? `${formatNumber(row.cashCount)} ${row.cashCount === 1 ? "subvención dineraria" : "subvenciones dinerarias"}` :
    "Sin subvenciones dinerarias";
  return (
    <>
      <header>
        <div className="flex flex-wrap items-center gap-3">
          <Link href="/organismos" className="inline-flex items-center gap-2 text-sm font-bold text-accent hover:underline">
            <ArrowLeft aria-hidden size={16} /> Organismos
          </Link>
          <span className="grow border-t border-line-strong" />
          <CopyLink />
        </div>
        <h1 className="mt-4 max-w-6xl text-[clamp(1.8rem,3.8vw,3.35rem)] leading-[1.05] font-[850] tracking-[-.045em] text-balance">{name}</h1>
        {context && (
          <p className="mt-3 flex items-start gap-2 text-sm leading-relaxed font-semibold wrap-anywhere text-muted">
            <Landmark size={16} aria-hidden className="mt-0.5 shrink-0 text-accent" /> {context}
          </p>
        )}
      </header>
      <section aria-label="Resumen del organismo" className={`mt-6 grid overflow-hidden rounded-xl border border-ink bg-elev ${top.length ? "lg:grid-cols-[39%_minmax(0,1fr)]" : ""}`}>
        <div className={`grid items-center gap-6 bg-ink p-5 text-paper sm:p-8 ${!top.length ? "md:grid-cols-2" : "content-center"}`}>
          <div className="@container min-w-0">
            <h2 className="flex items-center gap-2 font-mono text-xs font-bold tracking-widest uppercase">
              <span aria-hidden className="size-2.5 -rotate-10 bg-flame" />
              {headline}
            </h2>
            <p className="mt-3 font-poster leading-tight wrap-anywhere" style={{ fontSize: `min(4rem, ${Math.min(16, 205 / total.length)}cqw)` }}>
              {total}
            </p>
            <p className="mt-2 font-semibold">{subtitle}</p>
            {row.from && (
              <p className="mt-3 flex items-center gap-2 text-sm text-paper/85">
                <CalendarDays aria-hidden size={16} className="shrink-0" />
                {formatDate(row.from)}{row.to && row.to !== row.from && ` – ${formatDate(row.to)}`}
              </p>
            )}
          </div>
          <div>
            {!onlyCalls && (
              <dl className="mb-6 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-paper/30 pt-4 text-sm text-paper/80">
                <div><dt>Beneficiarios</dt><dd className="text-2xl font-extrabold text-paper">{formatNumber(row.beneficiaries)}</dd></div>
                <div><dt>Convocatorias</dt><dd className="text-2xl font-extrabold text-paper">{formatNumber(row.calls)}</dd></div>
                {!showGuarantees && row.guaranteeCount > 0 && (
                  <div className="col-span-full">
                    <dt>{formatNumber(row.guaranteeCount)} {row.guaranteeCount === 1 ? "garantía" : "garantías"} · valor nominal</dt>
                    <dd className="font-bold text-paper">{formatEuroExact(row.guarantee)}</dd>
                  </div>
                )}
                {(showGuarantees || row.cashCount > 0) && row.otherCount > 0 && (
                  <div className="col-span-full flex gap-2"><dt>Otros instrumentos</dt><dd className="font-bold text-paper">{formatNumber(row.otherCount)}</dd></div>
                )}
              </dl>
            )}
            {!!row.cashCount && !top.length && <p className="mb-4 text-sm">Sin entidades con identificador de persona jurídica para comparar.</p>}
            <a href="#actividad" className="inline-flex items-center gap-3 rounded-lg bg-[#ff6936] px-4 py-3 text-sm font-bold text-ink hover:bg-[#ff895e]">
              Ver {data.tab} <ArrowDown size={16} aria-hidden />
            </a>
          </div>
        </div>
        {top.length > 0 && <Recipients {...data} />}
      </section>
      <p className="mt-3 text-xs leading-relaxed text-muted">
        La ficha agrupa solo las ayudas de esta administración, departamento y órgano. Los organismos con el mismo nombre se contabilizan por separado.
      </p>
    </>
  );
}
