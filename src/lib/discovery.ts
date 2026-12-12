import type { SQLOutputValue } from 'node:sqlite';
import { asNumber, asString, getDb } from '@/lib/db';
import { caseProjectionAvailable } from '@/lib/cases';
import { publicSourceRow, redactPersonalIdentifiers, safePublicUrl } from '@/lib/redact-identifiers';

export type DiscoveryLead = { key:string; caseKey:string; otherCaseKey:string; kind:string; name:string; authority:string; nif:string; start:string; end:string; evidenceCount:number; info:Record<string,unknown> };
type Row=Record<string,SQLOutputValue>;
const clean = (value:unknown,key=''):unknown => typeof value==='string' ? (key.toLowerCase().includes('url') ? safePublicUrl(value) : redactPersonalIdentifiers(value)) : Array.isArray(value) ? value.map((x)=>clean(x,key)) : value && typeof value==='object' ? Object.fromEntries(Object.entries(value).map(([k,v])=>[k,clean(v,k)])) : value;
const map=(row:Row):DiscoveryLead=>{
  let info:Record<string,unknown>={};try {info=clean(JSON.parse(asString(row.info_json))) as Record<string,unknown>;} catch { /* Corrupt metadata remains empty. */ }
  return {key:asString(row.key),caseKey:asString(row.case_key),otherCaseKey:asString(row.other_case_key),kind:asString(row.kind),name:redactPersonalIdentifiers(asString(row.nombre)),authority:redactPersonalIdentifiers(asString(row.organismo)),nif:asString(row.nif),start:asString(row.desde),end:asString(row.hasta),evidenceCount:asNumber(row.evidence_count),info};
};
const isAvailable=async()=>{
  if (!(await caseProjectionAvailable())) return false;
  const db=await getDb();
  const has=(name:string)=>Boolean(db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(name));
  if (!['discovery_lead','programme_share','programme_share_item','procurement_legacy_lead','procurement_legacy_lead_window','procurement_legacy_lead_window_item','procurement_legacy_lead_item','placsp_meta','borme_empresa','borme_meta'].every(has)) return false;
  const meta=new Map((db.prepare("SELECT key,value FROM meta WHERE key LIKE 'discovery_%' OR key IN ('case_projection_at','detector_generation','programme_share_revision')").all() as {key:string;value:string}[]).map(r=>[r.key,r.value]));
  const source=(key:string)=>asString((db.prepare('SELECT value FROM placsp_meta WHERE key=?').get(key) as Row|undefined)?.value ?? null);
  const borme=asString((db.prepare("SELECT valor FROM borme_meta WHERE clave='generado_en'").get() as Row|undefined)?.valor ?? null);
  const captureTables=['discovery_registry_scope','discovery_registry_scope_doc','discovery_registry_match','discovery_registry_snapshot','discovery_registry_attempt'];
  const capturePresent=captureTables.some(has);if(capturePresent&&!captureTables.every(has))return false;
  const scope=capturePresent?asNumber((db.prepare('SELECT COALESCE(MAX(rowid),0) AS n FROM discovery_registry_scope').get() as Row).n):0;
  return meta.get('discovery_version')==='discovery-v2' && Boolean(meta.get('discovery_case_at')) && meta.get('discovery_case_at')===meta.get('case_projection_at') && meta.get('discovery_generation')===meta.get('detector_generation') && meta.get('discovery_programme_revision')===meta.get('programme_share_revision') && meta.get('discovery_procurement_revision')===source('procurement_legacy_lead_revision') && Boolean(borme) && meta.get('discovery_borme_generation')===borme && meta.get('discovery_registry_scope_id')===String(scope);
};
export type DiscoveryFilters={kind:string;q:string;sort:string};
export const listDiscovery=async(page:number,filters:DiscoveryFilters,selection?:{keys:string[];exclude:boolean})=>{
  if (!(await isAvailable())) return null;
  const db=await getDb();const kind=['procurement','programme','young'].includes(filters.kind)?filters.kind:'';
  const sort=filters.sort==='recent'?'recent':'relevance';const q=filters.q.trim().slice(0,120);
  const clauses:string[]=[];const args:string[]=[];
  if(kind){clauses.push('d.kind=?');args.push(kind);}
  if(q && redactPersonalIdentifiers(q)!==q) clauses.push('0');
  else if(q){clauses.push("(d.nombre LIKE ? ESCAPE '\\' OR d.nif LIKE ? ESCAPE '\\' OR d.organismo LIKE ? ESCAPE '\\' OR json_extract(d.info_json,'$.object') LIKE ? ESCAPE '\\' OR json_extract(d.info_json,'$.call_title') LIKE ? ESCAPE '\\' OR json_extract(d.info_json,'$.grant_title') LIKE ? ESCAPE '\\')");const needle=`%${q.replace(/[\\%_]/g,'\\$&')}%`;args.push(needle,needle,needle,needle,needle,needle);}
  if(selection){const keys=[...new Set(selection.keys)];if(keys.length>5000||keys.some(key=>!/^[a-f0-9]{64}$/.test(key)))throw new Error('invalid selection');if(!keys.length&&!selection.exclude)clauses.push('0');for(let i=0;i<keys.length;i+=400){const chunk=keys.slice(i,i+400);clauses.push(`d.case_key ${selection.exclude?'NOT IN':'IN'} (${chunk.map(()=>'?').join(',')})`);args.push(...chunk);}if(!selection.exclude&&keys.length>400){const n=Math.ceil(keys.length/400);clauses.splice(clauses.length-n,n,`(${Array.from({length:n},(_,i)=>`d.case_key IN (${keys.slice(i*400,i*400+400).map(()=>'?').join(',')})`).join(' OR ')})`);}}
  const where=clauses.length?`WHERE ${clauses.join(' AND ')}`:'';const total=asNumber((db.prepare(`SELECT COUNT(*) AS n FROM discovery_lead d ${where}`).get(...args) as Row).n);
  const pageSize = 20;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(page, pages);
  const order=sort==='recent'?'d.hasta DESC,d.rank':'d.rank';const rows=db.prepare(`SELECT d.* FROM discovery_lead d ${where} ORDER BY ${order} LIMIT ? OFFSET ?`).all(...args, pageSize, (current - 1) * pageSize) as Row[];
  return {rows:rows.map(map),total,page:current,pages,pageSize,filters:{kind,q,sort}};
};
export const getDiscoveryForCase=async(leadKey:string,caseKey:string)=>{
  if(!/^[a-f0-9]{64}$/.test(leadKey)||!(await isAvailable()))return null;
  const db=await getDb();const row=db.prepare('SELECT * FROM discovery_lead WHERE key=? AND case_key=?').get(leadKey,caseKey) as Row|undefined;
  if(!row)return null;
  const metadata=Object.fromEntries((db.prepare("SELECT key,value FROM meta WHERE key LIKE 'discovery_%'").all() as {key:string;value:string}[]).map(r=>[r.key,r.value]));
  const lead=map(row);const sourceKey=String(lead.info.source_key ?? '');const windowKey=String(lead.info.window_key ?? '');
  const entries=lead.kind==='procurement' ? db.prepare(`SELECT i.entrada_id,i.expediente,i.fecha,i.fecha_tipo,i.titulo,i.url FROM procurement_legacy_lead_window_item w JOIN procurement_legacy_lead_item i ON i.entrada_id=w.entrada_id AND i.lead_key=? WHERE w.window_key=? ORDER BY i.fecha,i.entrada_id`).all(sourceKey,windowKey).map(publicSourceRow) : [];
  const grants=lead.kind==='programme' ? db.prepare('SELECT c.id,c.fecha,c.importe FROM programme_share_item i JOIN concesion c ON c.id=i.grant_id WHERE i.pattern_key=? ORDER BY c.fecha,c.id').all(sourceKey).map(publicSourceRow) : [];
  const scope=Number(metadata.discovery_registry_scope_id || '0');
  const registryCapture=lead.kind==='young' && scope>0 ? db.prepare('SELECT cve,registry_sheet,outcome,sha256 FROM discovery_registry_scope_doc WHERE scope_id=? AND cve=? AND registry_sheet=?').all(scope,String(lead.info.dissolution_cve ?? ''),String(lead.info.registry_sheet ?? '')).map(publicSourceRow) : [];
  return {lead,metadata,entries,grants,registryCapture};
};
