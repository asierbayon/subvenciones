import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import Link from "next/link";
import { PageIntro,SetupNeeded } from "@/components/setup-needed";
import { guard } from "@/lib/db";
import { searchAuthorities } from "@/lib/authority";
import { parsePageNumber } from "@/lib/page-number";
import { formatEuro,formatNumber } from "@/lib/format";

export const metadata = { title: "Organismos" };

const Page = async ({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}) => {
  const params=await searchParams;const first=(v:string|string[]|undefined)=>Array.isArray(v)?v[0] ?? "":v ?? "";
  const data=await guard(()=>searchAuthorities(first(params.q),parsePageNumber(first(params.page))));
  if(data==='missing')return <SetupNeeded section="Organismos" />;
  if(!data)return <PageIntro eyebrow="Organismos" title="Estadísticas pendientes"><p>La agrupación por organismo exacto aún no se ha calculado para este índice.</p></PageIntro>;
  const href=(n:number)=>{const q=new URLSearchParams();if(data.q)q.set('q',data.q);if(n>1)q.set('page',String(n));return `/organismos${q.size?`?${q}`:''}`;};
  return <><PageIntro eyebrow="Organismos" title="¿Quién reparte el dinero?"><p>Cada ficha corresponde a una combinación registrada de administración, departamento y órgano. Dos denominaciones iguales pueden tener fichas distintas.</p></PageIntro>
    <form action="/organismos" className="flex gap-2"><label className="sr-only" htmlFor="authority-search">Buscar organismo</label><Input id="authority-search" name="q" defaultValue={data.q} className="min-w-0 max-w-md" placeholder="Nombre del organismo"/><Button type="submit">Buscar</Button></form>
    <p className="mt-4 text-sm text-muted">{formatNumber(data.total)} organismos · página {data.page} de {data.pages}</p>
    <ol className="mt-3 grid gap-2">{data.rows.map((row)=><li key={row.id} className="rounded-lg border border-line bg-elev p-4"><Link className="font-semibold text-accent underline" href={`/organismos/${row.key}`}>{row.name}</Link><p className="mt-1 text-sm text-muted">{[row.administration,row.department,row.body].filter(Boolean).join(' · ')}</p><p className="mt-1 text-sm">{formatEuro(row.cash)} en subvenciones concedidas · {formatNumber(row.calls)} convocatorias</p></li>)}</ol>
    <nav aria-label="Paginación de organismos" className="mt-5 flex gap-4 text-sm">{data.page>1?<Link className="text-accent underline" href={href(data.page-1)}>Anterior</Link>:null}{data.page<data.pages?<Link className="text-accent underline" href={href(data.page+1)}>Siguiente</Link>:null}</nav>
  </>;
};export default Page;
