import Link from "@/components/result-link";
import { PageIntro,SetupNeeded } from "@/components/setup-needed";
import { asNumber,getDb,guard } from "@/lib/db";
import { formatNumber } from "@/lib/format";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata(
  "/calidad",
  "Calidad de los datos de subvenciones",
  "Revisa registros con datos coincidentes, diferencias entre versiones de una concesión y nombres de organismos que comparten varias administraciones.",
);

const dateTime=(value:string)=>{const date=new Date(value);return Number.isNaN(date.valueOf())?value:`${new Intl.DateTimeFormat('es-ES',{dateStyle:'medium',timeStyle:'short',timeZone:'UTC'}).format(date)} UTC`;};
const Page=async()=>{
  const data=await guard(async()=>{
    const db=await getDb();
    db.exec('BEGIN');
    try {
    const has=(name:string)=>Boolean(db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(name));
    const count=(sql:string)=>asNumber((db.prepare(sql).get() as {n:number}).n);
    const stamp=has('detector_coverage_stamp') ? Object.fromEntries((db.prepare('SELECT key,value FROM detector_coverage_stamp').all() as {key:string;value:string}[]).map(r=>[r.key,r.value])) : {};
    const value=(table:string,keyColumn:string,valueColumn:string,key:string)=>has(table) ? String((db.prepare(`SELECT ${valueColumn} AS v FROM ${table} WHERE ${keyColumn}=?`).get(key) as {v:string}|undefined)?.v ?? '') : '';
    const stampFresh=stamp.version==='1' && Boolean(stamp.created_at) && Object.entries(stamp).every(([key,expected])=>{
      if(key==='version' || key==='created_at') return true;
      if(key.startsWith('meta:')) return value('meta','key','value',key.slice(5))===expected;
      if(key.startsWith('placsp:')) return value('placsp_meta','key','value',key.slice(7))===expected;
      if(key.startsWith('table:')) return String(Number(has(key.slice(6))))===expected;
      if(key==='borme:generation') return value('borme_meta','clave','valor','generado_en')===expected;
      if(key==='borme:recovery_scope') return String(has('borme_recovery_scope') ? asNumber((db.prepare('SELECT COALESCE(MAX(rowid),0) AS n FROM borme_recovery_scope').get() as {n:number}).n) : 0)===expected;
      if(key==='official:sanction_attempt') return String(has('official_attempt') ? asNumber((db.prepare("SELECT COALESCE(MAX(id),0) AS n FROM official_attempt WHERE kind='sanctions' AND status='ok'").get() as {n:number}).n) : 0)===expected;
      return false;
    });
    const distinctIds=has('meta') && (db.prepare("SELECT value FROM meta WHERE key='source_record_policy'").get() as {value:string}|undefined)?.value==='distinct_id_v1';
    return {distinctIds, matches:has('concesion_dup')?count('SELECT COUNT(*) AS n FROM concesion_dup'):null,
      conflicts:has('concesion_observacion_conflicto')?count('SELECT COUNT(*) AS n FROM concesion_observacion_conflicto'):null,
      ambiguous:count("SELECT COUNT(*) AS n FROM (SELECT organismo_norm FROM lut_organismo WHERE organismo_norm!='' GROUP BY organismo_norm HAVING COUNT(DISTINCT administracion)>1)"),
      examples:has('concesion_dup')?db.prepare('SELECT concesion_id,canon_id FROM concesion_dup ORDER BY concesion_id LIMIT 12').all() as {concesion_id:number;canon_id:number}[]:[],
      coverageAt:stampFresh ? stamp.created_at : '',
      coverage:has('detector_coverage') && stampFresh?db.prepare("SELECT detector,status,candidates,eligible,detail FROM detector_coverage WHERE generation=(SELECT value FROM meta WHERE key='detector_generation') AND (SELECT value FROM meta WHERE key='detectors_stale')='0' ORDER BY detector").all() as {detector:string;status:string;candidates:number|null;eligible:number|null;detail:string}[]:[],
      terms:has('term_source_attempt')?db.prepare('SELECT source,attempted_at,status,http_status FROM term_source_attempt WHERE rowid IN (SELECT MAX(rowid) FROM term_source_attempt GROUP BY source) ORDER BY source').all() as {source:string;attempted_at:string;status:string;http_status:number|null}[]:[],
      matchAudit:has('borme_match_audit') && has('borme_meta') && Boolean(db.prepare("SELECT 1 FROM borme_match_audit a JOIN borme_meta b ON b.clave='generado_en' AND b.valor=a.value WHERE a.key='borme_generation' AND a.value!=''").get()) ? Object.fromEntries((db.prepare('SELECT key,value FROM borme_match_audit').all() as {key:string;value:string}[]).map(r=>[r.key,r.value])) : null};
    } finally { db.exec('ROLLBACK'); }
  });
  if(data==='missing')return <SetupNeeded />;
  return <><PageIntro eyebrow="Calidad de datos" title="Cuentas que hay que revisar"><p>{data.distinctIds?'Los IDs de origen se mantienen separados mientras se revisan las coincidencias.':'Esta versión de los datos todavía agrupa algunos IDs con atributos coincidentes.'}</p></PageIntro>
    <div className="grid gap-3 sm:grid-cols-3">{[["IDs adicionales con atributos coincidentes",data.matches],["IDs con observaciones divergentes",data.conflicts],["Nombres compartidos por administraciones",data.ambiguous]].map(([label,count])=><div key={String(label)} className="rounded-xl border border-line bg-elev p-4"><p className="text-sm text-muted">{label}</p><p className="mt-1 text-xl font-bold">{typeof count==='number'?formatNumber(count):'Pendiente'}</p></div>)}</div>
    <p className="mt-4 text-sm text-muted">El primer recuento incluye los IDs adicionales, sin contar el ID de referencia de cada grupo. Atributos coincidentes no demuestran que sean copias. Los conflictos comparan observaciones de un mismo ID; el nombre de un organismo puede repetirse en distintas administraciones.</p>
    <p className="mt-3 text-sm text-muted">El parser anterior de PLACSP no conservaba identificadores de lote y podía reunir anuncios de distintos expedientes con claves coincidentes. Los registros históricos se conservan como contexto; corregirlos exige una nueva captura de la fuente, aún pendiente.</p>
    <section className="mt-6"><h2 className="font-display text-lg font-bold">Evaluación de detectores</h2>{data.coverage.length?<><p className="mt-1 text-xs text-muted">Estado calculado: {dateTime(data.coverageAt)}</p><ul className="mt-2 grid gap-2 text-sm">{data.coverage.map((row)=><li key={row.detector} className="rounded-lg border border-line p-3"><strong>{({procurement_legacy_title:'Títulos de contratos',procurement_cpv:'Contratos con CPV',registry_extinction:'Extinción registral',single_bidder_peers:'Ofertas frente a pares',sanctions_applicability:'Solapamientos de sanciones',programme_share_change:'Cambios de cuota en programas'} as Record<string,string>)[row.detector] ?? row.detector}</strong> · {row.status==='unavailable'?'No evaluado':row.status==='bounded_partial'?`Revisión parcial · ${formatNumber(row.candidates ?? 0)} candidatos`:row.status==='evaluated_no_eligible'?'Sin registros aptos':row.status==='evaluated_no_candidates'?'Evaluado, sin candidatos':`Evaluado · ${formatNumber(row.candidates ?? 0)} candidatos`}{row.eligible !== null ? ` · ${formatNumber(row.eligible)} registros aptos` : ''}<p className="mt-1 text-muted">{row.detail}</p></li>)}</ul></>:<p className="mt-2 text-sm text-muted">Estado de ejecución pendiente para esta versión de los datos.</p>}</section>
    <section className="mt-6"><h2 className="font-display text-lg font-bold">Fuentes de cargos locales</h2><p className="mt-1 text-sm text-muted">Una respuesta recibida no verifica el contenido ni las fechas de mandato.</p>{data.terms.length?<ul className="mt-2 grid gap-1 text-sm">{data.terms.map((row)=><li key={row.source}>{({sil_current:'Servicio de cargos municipales',interior_downloads:'Descargas electorales',interior_candidate_zip:'Archivo electoral por comprobar'} as Record<string,string>)[row.source] ?? row.source}: {row.status==='maintenance'?'en mantenimiento':row.status==='http_error'?'error HTTP':row.status==='request_failed'?'consulta fallida':'respuesta sin validar'}{row.http_status ? ` (${row.http_status})` : ''} · {dateTime(row.attempted_at)}</li>)}</ul>:<p className="mt-2 text-sm text-muted">Aún no se han registrado consultas para esta versión.</p>}</section>
    <section className="mt-6"><h2 className="font-display text-lg font-bold">Comparación de enlaces BORME</h2>{data.matchAudit?<p className="mt-2 text-sm text-muted">Comparación por NIF con la generación anterior: {data.matchAudit.gained} enlaces nuevos, {data.matchAudit.lost} perdidos, {data.matchAudit.changed_registry} cambios de hoja y {data.matchAudit.nif_contradiction} con identificadores publicados contradictorios. Una coincidencia por nombre necesita comprobación.</p>:<p className="mt-2 text-sm text-muted">Comparación pendiente para esta generación del registro.</p>}</section>
    <section className="mt-6"><h2 className="font-display text-lg font-bold">Información financiera</h2><p className="mt-2 text-sm text-muted">Las cuentas anuales y estados financieros no forman parte de las fuentes consultadas. No se ha evaluado la situación financiera de las entidades.</p></section>
    {data.distinctIds && data.examples.length?<section className="mt-6"><h2 className="font-display text-lg font-bold">Muestra de IDs con atributos coincidentes</h2><ul className="mt-2 grid gap-1 text-sm">{data.examples.map((r)=><li key={r.concesion_id}><Link className="text-accent underline" href={`/concesiones/${r.concesion_id}`}>{r.concesion_id}</Link> · <Link className="text-accent underline" href={`/concesiones/${r.canon_id}`}>{r.canon_id}</Link></li>)}</ul></section>:null}
  </>;
};export default Page;
