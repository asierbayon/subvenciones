import { ResultsPagination } from "@/components/pagination-bar";
import Link from "next/link";
import { FAMILY_LABELS, investigationHref } from "@/lib/case-labels";
import type { CaseRecord } from "@/lib/cases";
import { formatDate, formatEuro, formatNumber } from "@/lib/format";

type Page = {rows: CaseRecord[]; total:number; page:number; pages:number; pageSize:number; detector:string; scope:string};
export const CaseQueueRows = ({initial:page}:{initial:Page}) => {
  return <>
    <p id="resultados-casos" className="mt-5 text-sm text-muted tabular-nums">
      {formatNumber(page.total)} {page.total === 1 ? "caso" : "casos"}
      {page.pages > 1 && ` · página ${formatNumber(page.page)} de ${formatNumber(page.pages)}`}
    </p>
      {page.rows.length ? <ol className="mt-3 grid gap-3">{page.rows.map((row) => {
        return <li key={row.key} className="rounded-xl border border-line bg-elev p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2"><Link className="font-semibold text-accent underline" href={investigationHref(page, { key: row.key })}>{row.name}</Link>{!['procurement_lead','single_bidder'].includes(row.kind) ? <span className="font-semibold tabular-nums">{formatEuro(row.amount)} <span className="font-normal text-muted">{row.kind === 'procurement_cpv' ? 'adjudicado sin IVA' : row.kind === "minor" ? "contratos, base no verificada" : "concedido"}</span></span> : null}</div>
          <p className="mt-1 text-sm text-muted">{row.nif} · {row.authority} · {formatDate(row.date)} – {formatDate(row.endDate)} · {row.kind === 'procurement_lead' ? 'Títulos repetidos por verificar' : row.kind === 'single_bidder' ? 'Ofertas frente a pares por verificar' : row.kind === 'procurement_cpv' ? 'Contratos por CPV y periodo' : row.kind === "minor" ? "Contratos menores: importe histórico sin verificar" : `${formatNumber(row.grantCount)} concesiones`}</p>
          <p className="mt-2 text-xs text-muted">{row.families.map((f) => FAMILY_LABELS[f] ?? f).join(" · ")}</p><p className="mt-1 text-xs text-muted">{row.reason}</p>
        </li>;
      })}</ol> : <p className="mt-4 text-sm text-muted">No hay casos con este filtro.</p>}
    {page.pages > 1 && (
      <ResultsPagination
        label="Paginación de casos"
        page={page.page}
        pageSize={page.pageSize}
        total={page.total}
        href={(target) => `${investigationHref({ ...page, page: target })}#resultados-casos`}
      />
    )}
  </>;
};
