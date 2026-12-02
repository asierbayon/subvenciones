import Link from "next/link";
import { listBeneficiaryCases } from "@/lib/cases";
import { formatDate, formatEuro, formatNumber } from "@/lib/format";

export const BeneficiaryCases = async ({id}:{id:number}) => {
  const page=await listBeneficiaryCases(id,1,5);
  if (!page) return <p className="mt-7 text-sm text-muted">La proyección de casos está pendiente de actualización.</p>;
  return <section className="mt-8"><div className="flex flex-wrap items-baseline justify-between gap-2">
    <h2 className="font-display text-xl font-bold">Casos atribuibles · {formatNumber(page.total)}</h2>
    {page.total ? <Link className="text-sm text-accent underline" href={`/beneficiarios/${id}/casos`}>Ver todos</Link> : null}
  </div><p className="mt-1 text-sm text-muted">Incluye revisión, fuentes por verificar y contexto. Cada caso mantiene separado el importe de concesiones o contratos.</p>
    {page.rows.length ? <ul className="mt-3 grid gap-2">{page.rows.map((row) => <li key={row.key} className="rounded-lg border border-line p-3 text-sm">
      <Link className="font-medium text-accent underline" href={`/alertas/casos/${row.key}`}>{row.authority}</Link> · {formatDate(row.date)} – {formatDate(row.endDate)} · {row.kind === 'procurement_lead' ? 'Títulos de expedientes por verificar' : row.kind === 'single_bidder' ? 'Ofertas frente a pares por verificar' : row.kind === 'procurement_cpv' ? <>{formatEuro(row.amount)} adjudicado sin IVA</> : <>{formatEuro(row.amount)} · {row.kind === "minor" ? "contratos (base no verificada)" : `${formatNumber(row.grantCount)} concesiones`}</>}
    </li>)}</ul> : <p className="mt-2 text-sm text-muted">No hay casos en la proyección actual.</p>}
  </section>;
};
