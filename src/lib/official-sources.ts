import { asNumber, asString, getDb } from "@/lib/db";
import type { SQLOutputValue } from "node:sqlite";
import { redactPersonalIdentifiers, safePublicUrl } from "@/lib/redact-identifiers";

type Row = Record<string, SQLOutputValue>;
const hasSourceTables = async () => {
  const db = await getDb();
  return Boolean(db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='official_snapshot'").get());
};
const parseCoverage = (value: SQLOutputValue) => {
  try { return JSON.parse(asString(value)) as Record<string, unknown>; } catch { return {}; }
};
export const sourceStatus = async () => {
  if (!(await hasSourceTables())) return [];
  const db = await getDb();
  const attempts = db.prepare(`SELECT a.* FROM official_attempt a WHERE a.id = (
    SELECT MAX(b.id) FROM official_attempt b WHERE b.kind=a.kind AND b.request_url=a.request_url
      AND b.request_body=a.request_body AND b.requested_asof=a.requested_asof) ORDER BY a.id DESC`).all() as Row[];
  const result = attempts.map((attempt) => {
    const success = db.prepare(`SELECT s.id,s.sha256,s.coverage,s.retrieved_at,a.attempted_at
      FROM official_attempt a JOIN official_snapshot s ON s.id=a.snapshot_id
      WHERE a.kind=? AND a.request_url=? AND a.request_body=? AND a.requested_asof=? AND a.status='ok'
      ORDER BY a.id DESC LIMIT 1`).get(asString(attempt.kind),asString(attempt.request_url),asString(attempt.request_body),asString(attempt.requested_asof)) as Row | undefined;
    return {kind:asString(attempt.kind),scope:`${asString(attempt.request_url)}:${asString(attempt.requested_asof)}:${asString(attempt.request_body)}`,
      success:success ? {id:asNumber(success.id),url:safePublicUrl(asString(attempt.request_url)),asof:asString(attempt.requested_asof),at:asString(success.attempted_at),capturedAt:asString(success.retrieved_at),sha256:asString(success.sha256),coverage:parseCoverage(success.coverage)} : null,
      attempt:{at:asString(attempt.attempted_at),status:asString(attempt.status),message:redactPersonalIdentifiers(asString(attempt.message))}};
  });
  const seen=new Set(result.map((r) => r.kind));
  for (const kind of ["grants","call","sanctions","invente","oci"]) if (!seen.has(kind)) result.push({kind,scope:kind,success:null,attempt:{at:"",status:"",message:""}});
  return result;
};

// Each request scope keeps its most recent successful response. Match only the
// corporate identifier and keep the source snapshot/date alongside every row.
export const beneficiarySources = async (nif: string) => {
  if (!nif || !(await hasSourceTables())) return null;
  const db = await getDb();
  const latest = `WITH ranked AS (
    SELECT a.id AS attempt_id,a.snapshot_id,a.requested_asof,a.attempted_at,a.request_url,
      ROW_NUMBER() OVER (PARTITION BY a.kind,a.request_url,a.request_body,a.requested_asof ORDER BY a.id DESC) AS rank
    FROM official_attempt a WHERE a.kind=? AND a.status='ok'
  ), scopes AS (SELECT * FROM ranked WHERE rank=1)`;
  const find = (kind:string,table:string,fields:string,partition:string) => {
    const base = `${latest}, matches AS (
      SELECT ${fields},scopes.requested_asof,scopes.attempted_at,scopes.request_url,
        ROW_NUMBER() OVER (PARTITION BY ${partition} ORDER BY scopes.attempt_id DESC) AS item_rank
      FROM scopes JOIN ${table} v ON v.snapshot_id=scopes.snapshot_id WHERE v.nif=?
    ) SELECT * FROM matches WHERE item_rank=1`;
    const total=asNumber((db.prepare(`SELECT COUNT(*) AS n FROM (${base})`).get(kind,nif) as {n:number}).n);
    const rows=db.prepare(`${base} ORDER BY attempted_at DESC LIMIT 12`).all(kind,nif) as Row[];
    return {total,rows};
  };
  return {
    inventory:find("invente","official_invente","v.source_id,v.name,v.dir3,v.legal_form","v.source_id,scopes.requested_asof"),
    sanctions:find("sanctions","official_sanction","v.fingerprint,v.call_number,v.issued,v.start_date,v.end_date","v.fingerprint"),
    grants:find("grants","official_grant","v.grant_id,v.call_number,v.grant_date,v.registered_date,v.amount,v.instrument","v.grant_id"),
  };
};
export const callSources = async (number: string) => {
  if (!number || !(await hasSourceTables())) return null;
  const db = await getDb();
  const call = db.prepare(`SELECT s.id,a.attempted_at AS retrieved_at,a.request_url,c.call_id,c.raw_json FROM official_call c
    JOIN official_snapshot s ON s.id=c.snapshot_id JOIN official_attempt a ON a.snapshot_id=s.id AND a.status='ok' WHERE c.call_number=? ORDER BY a.id DESC LIMIT 1`).get(number) as Row | undefined;
  if (!call) return null;
  const docs = db.prepare("SELECT document_id,published,modified,name,url FROM official_call_document WHERE snapshot_id=? AND call_id=? ORDER BY published,document_id").all(asNumber(call.id),asNumber(call.call_id)) as Row[];
  let metadata: Record<string,unknown> = {};
  try { const raw=JSON.parse(asString(call.raw_json)); metadata={tipo:raw.tipoConvocatoria,reglamento:raw.reglamento,inicio:raw.fechaInicioSolicitud,fin:raw.fechaFinSolicitud}; } catch { /* Invalid stored metadata is not shown. */ }
  const announcements=asNumber((db.prepare("SELECT COUNT(*) AS n FROM official_call_announcement WHERE snapshot_id=? AND call_id=?").get(asNumber(call.id),asNumber(call.call_id)) as {n:number}).n);
  return {at:asString(call.retrieved_at),url:safePublicUrl(asString(call.request_url)),metadata,announcements,docs:docs.map((r) => ({id:asNumber(r.document_id),name:redactPersonalIdentifiers(asString(r.name)),published:asString(r.published),modified:asString(r.modified),url:safePublicUrl(asString(r.url))}))};
};

export const recentOfficialGrants = async (page: number) => {
  if (!(await hasSourceTables())) return null;
  const db=await getDb();
  const snapshot=db.prepare("SELECT s.id,a.attempted_at AS retrieved_at,s.coverage,a.request_url FROM official_attempt a JOIN official_snapshot s ON s.id=a.snapshot_id WHERE a.kind='grants' AND a.status='ok' ORDER BY a.id DESC LIMIT 1").get() as Row | undefined;
  if (!snapshot) return null;
  const table = db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='official_grant_reconciliation'").get();
  const relation = table ? "LEFT JOIN official_grant_reconciliation r ON r.snapshot_id=g.snapshot_id AND r.grant_id=g.grant_id" : "";
  const status = table ? "COALESCE(r.status,'unavailable')" : "'unavailable'";
  const reason = table ? "COALESCE(r.reason,'Enlace histórico pendiente de cálculo.')" : "'Enlace histórico pendiente de cálculo.'";
  const total=asNumber((db.prepare("SELECT COUNT(*) AS n FROM official_grant WHERE snapshot_id=?").get(asNumber(snapshot.id)) as {n:number}).n);
  const pages=Math.max(1,Math.ceil(total/20));const current=Math.min(page,pages);
  const rows=db.prepare(`SELECT g.grant_id,g.call_id,g.call_number,g.nif,g.grant_date,g.registered_date,g.amount,g.instrument,
    json_extract(g.raw_json,'$.beneficiario') AS name,${status} AS status,${reason} AS reason
    FROM official_grant g ${relation} WHERE g.snapshot_id=? ORDER BY g.registered_date DESC,g.grant_id DESC LIMIT 20 OFFSET ?`)
    .all(asNumber(snapshot.id),(current-1)*20) as Row[];
  return {at:asString(snapshot.retrieved_at),url:asString(snapshot.request_url),coverage:parseCoverage(snapshot.coverage),total,page:current,pages,
    rows:rows.map((r) => ({id:asNumber(r.grant_id),callId:asNumber(r.call_id),callNumber:asString(r.call_number),nif:asString(r.nif),name:redactPersonalIdentifiers(asString(r.name)),date:asString(r.grant_date),registered:asString(r.registered_date),instrument:asString(r.instrument),amount:typeof r.amount==='number'?r.amount:null,status:asString(r.status),reason:asString(r.reason)}))};
};
