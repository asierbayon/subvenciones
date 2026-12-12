import { ResultsPagination } from "@/components/pagination-bar";
import { EmptyState } from "@/components/setup-needed";
import { investigationHref } from "@/lib/case-labels";
import Link from '@/components/result-link';
import { ArrowRight, Building2, Landmark, PieChart } from 'lucide-react';
import type { DiscoveryFilters, DiscoveryLead } from '@/lib/discovery';
import { formatEuro,formatNumber } from '@/lib/format';

type Page={rows:DiscoveryLead[];total:number;page:number;pages:number;pageSize:number;filters:DiscoveryFilters};
const pct=(v:unknown)=>`${new Intl.NumberFormat('es-ES',{minimumFractionDigits:1,maximumFractionDigits:1}).format(Number(v)*100)} %`;
const array=(v:unknown):unknown[]=>Array.isArray(v)?v:[];
const days=(start:unknown,end:unknown)=>{const a=Date.parse(`${String(start)}T00:00:00Z`),b=Date.parse(`${String(end)}T00:00:00Z`);return Number.isFinite(a)&&Number.isFinite(b)?Math.round((b-a)/86400000):null;};
const href=(lead:DiscoveryLead)=>`/alertas/casos/${lead.caseKey}?lead=${lead.key}`;

export const DiscoveryPreview = ({ lead, list }: { lead: DiscoveryLead; list?: Page }) => {
  const info = lead.info;
  const shares = array(info.shares);
  const span = days(lead.start, lead.end);
  const Icon = lead.kind === 'programme' ? PieChart : lead.kind === 'procurement' ? Landmark : Building2;
  const label = lead.kind === 'programme' ? 'Cuota en convocatoria' : lead.kind === 'procurement' ? 'Contratación' : 'Registro y concesión';
  const metric = lead.kind === 'programme' ? `${pct(shares[0])} → ${pct(shares[1])}` : lead.kind === 'procurement' ? `${formatNumber(lead.evidenceCount)} expedientes` : formatEuro(Number(info.grant_amount));
  const context = lead.kind === 'programme' ? 'del importe observado' : lead.kind === 'procurement' ? (span === null ? 'fechas por comprobar' : `en ${span} días · fechas por comprobar`) : 'coincidencia registral por nombre';
  return <Link href={list ? investigationHref(list, { key: lead.caseKey, lead: lead.key }) : href(lead)} className="group grid items-center gap-4 rounded-lg border border-ink bg-elev p-5 transition-colors hover:bg-highlight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 sm:grid-cols-[minmax(0,1fr)_13rem_auto]">
    <div className="flex min-w-0 items-start gap-3">
      <span className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-full border border-ink bg-flame text-black"><Icon aria-hidden="true" size={20} /></span>
      <div className="min-w-0">
        <p className="font-mono text-xs font-bold text-accent uppercase">{label}</p>
        <h3 className="mt-1 font-display text-base font-bold leading-snug group-hover:text-accent">{lead.name}</h3>
        <p className="mt-1 line-clamp-1 text-sm text-muted">{lead.authority}</p>
      </div>
    </div>
    <div className="pl-13 sm:pl-0">
      <p className="text-2xl font-extrabold tracking-tight tabular-nums">{metric}</p>
      <p className="mt-0.5 text-xs text-muted">{context}</p>
    </div>
    <span className="inline-flex items-center gap-2 pl-13 text-sm font-semibold text-accent sm:pl-0"><span className="sm:sr-only">Abrir la pista</span><ArrowRight aria-hidden="true" size={18} className="transition-transform group-hover:translate-x-1" /></span>
  </Link>;
};

export function DiscoveryList({ initial: list }: { initial: Page }) {
  const { page, pages, pageSize, rows, total } = list;
  if (!rows.length) {
    const filtered = list.filters.q || list.filters.kind;
    return (
      <div className="mt-4">
        <EmptyState
          title={filtered ? "Ninguna pista coincide" : "Aún no hay pistas destacadas"}
          action={
            <Link className="section-link text-accent" href={filtered ? "/alertas#pistas-destacadas" : "/alertas/detectores"}>
              {filtered ? "Ver todas las pistas" : "Explorar indicadores"} <ArrowRight aria-hidden size={16} />
            </Link>
          }
        >
          {filtered
            ? "Prueba con una sola palabra del nombre de la entidad o amplía el tipo de pista."
            : "Puedes consultar qué patrones buscamos en subvenciones, contratos y registros."}
        </EmptyState>
      </div>
    );
  }

  return (
    <>
      <p className="mt-3 text-sm text-muted tabular-nums">
        {formatNumber(total)} {total === 1 ? "pista" : "pistas"}
        {pages > 1 && ` · página ${formatNumber(page)} de ${formatNumber(pages)}`}
      </p>
      <ol className="mt-3 grid gap-3">
        {rows.map((lead) => (
          <li key={lead.key}><DiscoveryPreview lead={lead} list={list} /></li>
        ))}
      </ol>
      {pages > 1 && (
        <ResultsPagination
          label="Paginación de pistas"
          page={page}
          pageSize={pageSize}
          total={total}
          href={(target) => `${investigationHref({ ...list, page: target })}#pistas-destacadas`}
        />
      )}
    </>
  );
}
