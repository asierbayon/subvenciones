import Link from "next/link";
import { PageIntro,SetupNeeded } from "@/components/setup-needed";
import { asNumber,getDb,guard } from "@/lib/db";
import { formatNumber } from "@/lib/format";
const Page=async()=>{
  const data=await guard(async()=>{
    const db=await getDb();
    const has=(name:string)=>Boolean(db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(name));
    const count=(sql:string)=>asNumber((db.prepare(sql).get() as {n:number}).n);
    const distinctIds=has('meta') && (db.prepare("SELECT value FROM meta WHERE key='source_record_policy'").get() as {value:string}|undefined)?.value==='distinct_id_v1';
    return {distinctIds, matches:has('concesion_dup')?count('SELECT COUNT(*) AS n FROM concesion_dup'):null,
      conflicts:has('concesion_observacion_conflicto')?count('SELECT COUNT(*) AS n FROM concesion_observacion_conflicto'):null,
      ambiguous:count("SELECT COUNT(*) AS n FROM (SELECT organismo_norm FROM lut_organismo WHERE organismo_norm!='' GROUP BY organismo_norm HAVING COUNT(DISTINCT administracion)>1)"),
      examples:has('concesion_dup')?db.prepare('SELECT concesion_id,canon_id FROM concesion_dup ORDER BY concesion_id LIMIT 12').all() as {concesion_id:number;canon_id:number}[]:[]};
  });
  if(data==='missing')return <SetupNeeded />;
  return <><PageIntro eyebrow="Calidad de datos" title="Registros para comprobar"><p>{data.distinctIds?'Los IDs de origen se mantienen separados mientras se revisan las coincidencias.':'Esta versión de los datos todavía agrupa algunos IDs con atributos coincidentes.'}</p></PageIntro>
    <div className="grid gap-3 sm:grid-cols-3">{[["IDs adicionales con atributos coincidentes",data.matches],["IDs con observaciones divergentes",data.conflicts],["Nombres compartidos por administraciones",data.ambiguous]].map(([label,count])=><div key={String(label)} className="rounded-xl border border-line bg-elev p-4"><p className="text-sm text-muted">{label}</p><p className="mt-1 text-xl font-bold">{typeof count==='number'?formatNumber(count):'Pendiente'}</p></div>)}</div>
    <p className="mt-4 text-sm text-muted">El primer recuento incluye los IDs adicionales, sin contar el ID de referencia de cada grupo. Atributos coincidentes no demuestran que sean copias. Los conflictos comparan observaciones de un mismo ID; el nombre de un organismo puede repetirse en distintas administraciones.</p>
    <p className="mt-3 text-sm text-muted">El parser anterior de PLACSP no conservaba identificadores de lote y podía reunir anuncios de distintos expedientes con claves coincidentes. Los registros históricos se conservan como contexto; corregirlos exige una nueva captura de la fuente, aún pendiente.</p>
    {data.distinctIds && data.examples.length?<section className="mt-6"><h2 className="font-display text-lg font-bold">Muestra de IDs con atributos coincidentes</h2><ul className="mt-2 grid gap-1 text-sm">{data.examples.map((r)=><li key={r.concesion_id}><Link className="text-accent underline" href={`/concesiones/${r.concesion_id}`}>{r.concesion_id}</Link> · <Link className="text-accent underline" href={`/concesiones/${r.canon_id}`}>{r.canon_id}</Link></li>)}</ul></section>:null}
  </>;
};export default Page;
