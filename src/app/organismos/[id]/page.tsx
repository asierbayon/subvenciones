import Link from "next/link";
import { notFound } from "next/navigation";
import { PageIntro,SetupNeeded } from "@/components/setup-needed";
import { Fact } from "@/components/facts";
import { guard } from "@/lib/db";
import { getAuthority } from "@/lib/authority";
import { parsePageNumber } from "@/lib/page-number";
import { InstrumentBadge } from "@/components/instrument-badge";
import { formatDate,formatEuro,formatNumber } from "@/lib/format";

export const metadata = { title: "Ficha del organismo" };

const Page = async ({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<Record<string,string|string[]|undefined>>}) => {
  const key=(await params).id;if(!/^[a-f0-9]{64}$/.test(key))notFound();const p=await searchParams;
  const first=(v:string|string[]|undefined)=>Array.isArray(v)?v[0] ?? "":v ?? "";
  const data=await guard(()=>getAuthority(key,first(p.tab),parsePageNumber(first(p.page))));
  if(data==='missing')return <SetupNeeded />;
  if(!data)return <PageIntro eyebrow="Organismo" title="Estadísticas pendientes"><p>Esta ficha requiere la agregación por organismo exacto.</p></PageIntro>;
  if(data.missing)notFound();const a=data.authority;
  const href=(tab:string,n=1)=>`/organismos/${key}?tab=${tab}${n>1?`&page=${n}`:''}`;
  return <><PageIntro eyebrow="Organismo registrado" title={a.name}><p>{[a.administration,a.department,a.body].filter(Boolean).join(' · ')}</p></PageIntro>
    <p className="mb-4 text-sm text-muted">Esta ficha usa la combinación exacta de administración, departamento y órgano del volcado. Los nombres iguales de otras administraciones no se suman.</p>
    <dl className="grid gap-3 sm:grid-cols-3"><Fact label="Subvenciones concedidas" value={`${formatNumber(a.cashCount)} · ${formatEuro(a.cash)}`}/><Fact label="Garantías nominales" value={`${formatNumber(a.guaranteeCount)} · ${formatEuro(a.guarantee)}`}/><Fact label="Convocatorias" value={formatNumber(a.calls)}/><Fact label="Beneficiarios" value={formatNumber(a.beneficiaries)}/><Fact label="Otros instrumentos" value={formatNumber(a.otherCount)}/><Fact label="Periodo de concesiones" value={`${formatDate(a.from)} – ${formatDate(a.to)}`}/></dl>
    <section className="mt-8"><h2 className="font-display text-lg font-bold">Concentración descriptiva</h2><p className="mt-1 text-sm text-muted">Hasta cinco beneficiarios con identificador de entidad jurídica por importe concedido en subvenciones. Es contexto, no prueba de irregularidad; los porcentajes usan el total de subvenciones del organismo.</p><ol className="mt-3 grid gap-2">{data.top.map((row)=><li key={row.id} className="text-sm"><Link className="text-accent underline" href={`/beneficiarios/${row.id}`}>{row.name}</Link> · {formatEuro(row.amount)} · {a.cash>0 ? `${(row.amount/a.cash*100).toLocaleString('es-ES',{maximumFractionDigits:1})} %` : '—'}</li>)}</ol></section>
    <section className="mt-8"><div className="flex gap-4 text-sm"><Link href={href('concesiones')} className="text-accent underline">Concesiones</Link><Link href={href('convocatorias')} className="text-accent underline">Convocatorias</Link></div><h2 className="mt-4 font-display text-lg font-bold">{data.tab==='convocatorias'?'Convocatorias':'Concesiones'} · {formatNumber(data.total)}</h2>
      <ol className="mt-3 grid gap-2">{data.rows.map((row)=><li key={row.id} className="flex flex-wrap items-center rounded-lg border border-line p-3 text-sm">{data.tab==='convocatorias' && row.code && row.uniqueCode ? <Link href={`/convocatorias/${row.code}`} className="text-accent underline">{row.title}</Link> : data.tab==='concesiones' ? <Link href={`/concesiones/${row.id}`} className="text-accent underline">{row.beneficiary || `Concesión ${row.id}`}</Link> : <>{row.title}{row.code ? ` · BDNS ${row.code} (código compartido)` : ''}</>} · {formatDate(row.date)}{data.tab==='concesiones' ? <> · <InstrumentBadge value={row.instrument} /> · <span className="tabular-nums">{formatEuro(row.amount)}</span></> : null}</li>)}</ol>
      <nav aria-label="Paginación del organismo" className="mt-5 flex gap-4 text-sm">{data.page>1?<Link className="text-accent underline" href={href(data.tab,data.page-1)}>Anterior</Link>:null}{data.page<data.pages?<Link className="text-accent underline" href={href(data.tab,data.page+1)}>Siguiente</Link>:null}</nav></section>
  </>;
};export default Page;
