import { EmptyState } from "@/components/setup-needed";
import { ArrowRight, CalendarDays, ChevronRight } from "lucide-react";
import Link from "@/components/result-link";
import { listBeneficiaryCases, type CaseRecord } from "@/lib/cases";
import { formatDate, formatEuro, formatNumber } from "@/lib/format";

const CaseAmount = ({ row }: { row: CaseRecord }) => {
  if (row.kind === "procurement_lead" || row.kind === "single_bidder") {
    return (
      <span className="text-sm font-semibold text-terra">
        {row.kind === "procurement_lead" ? "Títulos de expedientes por verificar" : "Ofertas frente a pares por verificar"}
      </span>
    );
  }
  const label = row.kind === "procurement_cpv" ? "Adjudicado sin IVA"
    : row.kind === "minor" ? "Contratos (base no verificada)"
    : `${formatNumber(row.grantCount)} ${row.grantCount === 1 ? "concesión" : "concesiones"}`;
  return (
    <span className="flex flex-wrap items-baseline gap-x-2 sm:block">
      <strong className="text-lg font-extrabold tracking-tight tabular-nums">{formatEuro(row.amount)}</strong>
      <span className="block text-xs text-muted">{label}</span>
    </span>
  );
};

export const BeneficiaryCaseList = ({ rows, compact = false }: { rows: CaseRecord[]; compact?: boolean }) => {
  if (!rows.length) return (
    <div className="mt-4">
      <EmptyState compact={compact} title="Sin casos asociados">
        Los datos actuales no incluyen casos para este beneficiario.{" "}
        <Link className="text-accent underline" href="/alertas/detectores">Ver qué patrones buscamos</Link>
      </EmptyState>
    </div>
  );

  return (
    <ol className="mt-4 divide-y divide-line rounded-xl border border-line bg-elev">
      {rows.map((row) => (
        <li key={row.key} className="relative grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-2 p-4 wrap-anywhere transition-colors hover:bg-highlight/60 sm:grid-cols-[1fr_auto_auto] sm:gap-x-5 sm:px-5">
          <div className="min-w-0">
            <Link href={`/alertas/casos/${row.key}`}
              className="text-[15px] leading-snug font-extrabold tracking-tight after:absolute after:inset-0 hover:text-accent">
              {row.authority || "Organismo sin identificar"}
              <span className="sr-only"> · {formatDate(row.date)}</span>
            </Link>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-muted">
              <CalendarDays size={14} aria-hidden className="shrink-0" />
              {formatDate(row.date)}{row.endDate && row.date !== row.endDate && ` – ${formatDate(row.endDate)}`}
            </p>
          </div>
          <div className="sm:max-w-48 sm:text-right"><CaseAmount row={row} /></div>
          <ChevronRight className="col-start-2 row-span-2 row-start-1 text-accent sm:col-start-3 sm:row-span-1" size={18} aria-hidden />
        </li>
      ))}
    </ol>
  );
};

export const BeneficiaryCases = async ({ id }: { id: number }) => {
  const page = await listBeneficiaryCases(id, 1, 5);
  if (!page) return (
    <EmptyState compact title="Pistas de investigación">
      Los casos de este beneficiario están pendientes de actualización.
    </EmptyState>
  );
  return (
    <section className="min-w-0" aria-labelledby="casos">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="casos" className="flex items-center gap-3 text-2xl font-extrabold sm:text-3xl">
          Pistas de investigación
          <span className="rounded-md bg-accent-soft px-2 py-1 font-mono text-base leading-none text-accent">{formatNumber(page.total)}</span>
        </h2>
        {page.total > 0 && (
          <Link className="section-link text-accent" href={`/beneficiarios/${id}/casos`}>
            Ver todos <ArrowRight size={16} aria-hidden />
          </Link>
        )}
      </div>
      <p className="mt-2 text-sm text-muted">Los patrones detectados no demuestran una irregularidad. Los importes de contratos y concesiones se muestran por separado.</p>
      <BeneficiaryCaseList rows={page.rows} compact />
    </section>
  );
};
