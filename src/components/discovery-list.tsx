import Link from 'next/link';
import { ArrowRight, Building2, Landmark, PieChart } from 'lucide-react';
import type { DiscoveryFilters, DiscoveryLead } from '@/lib/discovery';
import { formatDate,formatEuro,formatNumber } from '@/lib/format';

type Page={rows:DiscoveryLead[];total:number;page:number;pages:number;filters:DiscoveryFilters};
const pct=(v:unknown)=>`${new Intl.NumberFormat('es-ES',{minimumFractionDigits:1,maximumFractionDigits:1}).format(Number(v)*100)} %`;
const registryEvent=(value:unknown)=>({voluntaria:'una disolución voluntaria',concurso:'un concurso',extincion:'una extinción',disolucion:'una disolución',provisional:'un cierre provisional'} as Record<string,string>)[String(value)] ?? 'una anotación registral';
const sourceEvent=(value:unknown)=>String(value ?? '').split('+').map(part=>({voluntaria:'disolución voluntaria',extincion:'extinción',disolucion:'disolución',provisional:'cierre provisional de la hoja'} as Record<string,string>)[part]).filter(Boolean).join(' y ') || 'acto registral';
const array=(v:unknown):unknown[]=>Array.isArray(v)?v:[];
const days=(start:unknown,end:unknown)=>{const a=Date.parse(`${String(start)}T00:00:00Z`),b=Date.parse(`${String(end)}T00:00:00Z`);return Number.isFinite(a)&&Number.isFinite(b)?Math.round((b-a)/86400000):null;};
const href=(lead:DiscoveryLead)=>`/alertas/casos/${lead.caseKey}?lead=${lead.key}`;

export const DiscoveryPreview = ({ lead }: { lead: DiscoveryLead }) => {
  const info = lead.info;
  const shares = array(info.shares);
  const span = days(lead.start, lead.end);
  const Icon = lead.kind === 'programme' ? PieChart : lead.kind === 'procurement' ? Landmark : Building2;
  const label = lead.kind === 'programme' ? 'Cuota en convocatoria' : lead.kind === 'procurement' ? 'Contratación' : 'Registro y concesión';
  const metric = lead.kind === 'programme' ? `${pct(shares[0])} → ${pct(shares[1])}` : lead.kind === 'procurement' ? `${formatNumber(lead.evidenceCount)} expedientes` : formatEuro(Number(info.grant_amount));
  const context = lead.kind === 'programme' ? 'del importe observado' : lead.kind === 'procurement' ? (span === null ? 'fechas por comprobar' : `en ${span} días · fechas por comprobar`) : 'coincidencia registral por nombre';
  return <Link href={href(lead)} className="group grid items-center gap-4 rounded-lg border border-ink bg-elev p-5 transition-colors hover:bg-highlight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 sm:grid-cols-[minmax(0,1fr)_13rem_auto]">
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

export const DiscoveryCard=({lead,detail=false}:{lead:DiscoveryLead;detail?:boolean})=>{
  if (!detail) return <DiscoveryPreview lead={lead} />;
  const info=lead.info;const shares=array(info.shares), amounts=array(info.recipient_amounts),pools=array(info.pool_amounts),years=array(info.years),recipients=array(info.recipients),grants=array(info.grants);
  const supported=info.same_act_supported===true,eventGap=supported?days(info.grant_date,info.source_event_date):null;
  const span=days(lead.start,lead.end),poolChange=Number(pools[0])>0?Math.round((Number(pools[1])/Number(pools[0])-1)*100):null;
  const title=lead.kind==='programme'?`Del ${pct(shares[0])} al ${pct(shares[1])} de una convocatoria`:lead.kind==='procurement'?`${formatNumber(lead.evidenceCount)} expedientes${span!==null?` en ${span} días`:''}`:supported?`${formatEuro(Number(info.grant_amount))} concedidos${eventGap!==null?`, ${eventGap} días antes de una fecha registral de ${sourceEvent(info.source_event_type)}`:' y un acto registral'}`:info.dissolution_date?`${formatEuro(Number(info.grant_amount))} y una posible anotación posterior por comprobar`:'Una concesión y una fecha registral próximas';
  return <article className="rounded-xl border border-line bg-elev p-4 shadow-2xs">
    <p className="text-xs font-semibold uppercase tracking-wide text-accent">{lead.kind==='programme'?'Cambio observado':lead.kind==='procurement'?'Contratación':'Registro y concesión'}</p>
    <h3 className="mt-1 font-display text-lg font-bold leading-snug">{detail?title:<Link href={href(lead)} className="text-ink underline decoration-accent/40 underline-offset-4 hover:text-accent">{title}</Link>}</h3>
    <p className="mt-1 text-sm font-medium">{lead.name} · {lead.authority}</p>
    {lead.kind==='programme'?<><p className={`mt-2 text-sm font-medium ${detail?'':'line-clamp-2'}`}>{String(info.call_title || 'Convocatoria')}</p><p className="mt-1 text-sm leading-relaxed">{String(years[0])}–{String(years[1])}: su importe concedido pasó de {formatEuro(Number(amounts[0]))} a {formatEuro(Number(amounts[1]))}{poolChange===null?'.':poolChange<0?`, mientras el total observado bajó un ${Math.abs(poolChange)} %.`:poolChange>0?`, mientras el total observado subió un ${poolChange} %.`:'.'} {String(recipients[0])} → {String(recipients[1])} destinatarios.</p><details className="mt-1 text-xs text-muted"><summary className="cursor-pointer">Ver cifras y alcance</summary><p>Total observado: {formatEuro(Number(pools[0]))} → {formatEuro(Number(pools[1]))}; {String(grants[0])} → {String(grants[1])} concesiones. {info.fiscal_public_prefix?'Clasificación fiscal pública inferida del NIF; no acredita titularidad.':''}</p></details></>:null}
    {lead.kind==='procurement'?<><p className={`mt-2 text-sm font-medium ${detail?'':'line-clamp-2'}`}>{String(info.object || 'Objeto por comprobar')}</p><p className="mt-1 text-sm leading-relaxed">Fechas registradas entre {formatDate(lead.start)} y {formatDate(lead.end)}.</p>{info.routine_context?<p className="mt-1 text-xs text-muted">El título sugiere un suministro o gasto recurrente; revisa el objeto de los expedientes.</p>:null}<details className="mt-1 text-xs text-muted"><summary className="cursor-pointer">Ver fechas y fuentes</summary><p>{String(info.award_dates ?? 0)} fechas de adjudicación y {String(info.publication_dates ?? 0)} de publicación; {String(info.source_links ?? 0)} enlaces declarados, sin verificar descarga. Importe sin verificar.</p></details></>:null}
    {lead.kind==='young'?<><p className={`mt-2 text-sm font-medium ${detail?'':'line-clamp-2'}`}>{String(info.grant_title || 'Convocatoria')}</p><p className="mt-1 text-sm leading-relaxed">Concesión: <strong>{formatDate(String(info.grant_date ?? ''))}</strong>{supported?`; ${info.source_date_role==='inscription'?'inscripción':'publicación'}: ${formatDate(String(info.source_event_date))}. El anuncio se publicó el ${formatDate(String(info.source_publication_date))}.`:info.dissolution_date?`; el extracto recoge otra fecha registral que debe comprobarse. El historial agregado incluye ${registryEvent(info.dissolution_cause_in_aggregate)}.`:`, por ${formatEuro(Number(info.grant_amount))}.`}</p>{info.expected_scheme_terms?<p className="mt-1 text-xs text-muted">La convocatoria menciona creación, empleo o COVID; consulta si ese objetivo explica la proximidad.</p>:null}</>:null}
    <p className="mt-2 text-xs text-muted">{lead.kind==='young'?(supported?'Identidad relacionada por nombre; NIF por comprobar.':'Identidad relacionada por nombre; fechas registrales por comprobar.'):lead.kind==='procurement'?'Títulos y fechas necesitan comprobación en los expedientes.':'Comparación de concesiones observadas; no acredita pagos.'}</p>
    <p className="mt-2 text-sm">{detail?<><strong>Qué comprobar:</strong> {String(info.next_check ?? '')}</>:<Link className="font-semibold text-accent underline" href={href(lead)}>Ver la evidencia y qué comprobar</Link>}</p>
  </article>;
};

export const DiscoveryList=({initial:page}:{initial:Page})=>{
  const pageUrl=(n:number)=>{const p=new URLSearchParams();if(page.filters.kind)p.set('tipo',page.filters.kind);if(page.filters.q)p.set('q',page.filters.q);if(page.filters.sort==='recent')p.set('orden','recent');if(n>1)p.set('page',String(n));return `/alertas${p.size?`?${p}`:''}`;};
  return <><p className="mt-3 text-sm text-muted">{formatNumber(page.total)} pistas · página {formatNumber(page.page)} de {formatNumber(page.pages)}</p><ol className="mt-3 grid gap-3">{page.rows.map(lead=><li key={lead.key}><DiscoveryCard lead={lead}/></li>)}</ol>{!page.rows.length?<p className="mt-4 text-sm text-muted">No hay pistas con estos filtros.</p>:null}<nav aria-label="Paginación de pistas" className="mt-5 flex flex-wrap gap-4 text-sm">{page.page>1?<Link className="text-accent underline" href={pageUrl(page.page-1)}>Anterior</Link>:null}{page.page<page.pages?<Link className="text-accent underline" href={pageUrl(page.page+1)}>Siguiente</Link>:null}</nav></>;
};
