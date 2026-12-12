import { caseGuides } from "@/lib/case-guide";
import { programmeEvidenceSql } from "@/lib/programme-evidence";
import { asNumber, asNumberOrNull, asString, getDb } from "@/lib/db";
import type { SQLOutputValue } from "node:sqlite";
import { publicSourceRow, redactPersonalIdentifiers, safePublicUrl } from "@/lib/redact-identifiers";

const plainRows = (rows: Record<string, SQLOutputValue>[]) => rows.map((row) => publicSourceRow(row));

export type CaseRecord = {
  key: string; kind: string; grantId: number | null; beneficiaryId: number | null; nif: string; name: string;
  authorityId: number | null; authority: string; date: string; endDate: string; amount: number | null; grantCount: number; families: string[];
  priority: string; quality: string; reason: string;
};
export type CaseEvidence = { family: string; detector: string; detectorId: number; grantId: number };
const map = (r: Record<string, SQLOutputValue>): CaseRecord => ({
  key: asString(r.key), kind: asString(r.tipo), grantId: asNumberOrNull(r.concesion_id), beneficiaryId: asNumberOrNull(r.beneficiario_id),
  nif: asString(r.nif), name: redactPersonalIdentifiers(asString(r.nombre)), authorityId: asNumberOrNull(r.organismo_id),
  authority: redactPersonalIdentifiers(asString(r.organismo)), date: asString(r.fecha), endDate: asString(r.fecha_fin), amount: asNumberOrNull(r.importe), grantCount: asNumber(r.n_concesiones),
  families: asString(r.familias).split(",").filter(Boolean), priority: asString(r.prioridad), quality: asString(r.calidad), reason: asString(r.razon),
});
export { FAMILY_LABELS, DETECTOR_LINKS } from "@/lib/case-labels";
import { caseDetector } from "@/lib/case-labels";
export const caseProjectionAvailable = async () => {
  const db = await getDb();
  const tableCount = db.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type='table' AND name IN ('case_record','case_evidence','case_grant','case_qualified_fact')").get() as {n:number};
  const stale = db.prepare("SELECT value FROM meta WHERE key='detectors_stale'").get() as {value: string} | undefined;
  const generation = db.prepare("SELECT value FROM meta WHERE key='detector_generation'").get() as {value:string} | undefined;
  const projection = db.prepare("SELECT value FROM meta WHERE key='case_detector_generation'").get() as {value:string} | undefined;
  const version = db.prepare("SELECT value FROM meta WHERE key='case_projection_version'").get() as {value:string} | undefined;
  const placsp = db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='placsp_meta'").get();
  const leadRevision = placsp ? db.prepare("SELECT value FROM placsp_meta WHERE key='procurement_legacy_lead_revision'").get() as {value:string}|undefined : undefined;
  const sourceGeneration = placsp ? db.prepare("SELECT value FROM placsp_meta WHERE key='generado'").get() as {value:string}|undefined : undefined;
  const leadGeneration = placsp ? db.prepare("SELECT value FROM placsp_meta WHERE key='procurement_legacy_lead_source_generation'").get() as {value:string}|undefined : undefined;
  const leadVersion = placsp ? db.prepare("SELECT value FROM placsp_meta WHERE key='procurement_legacy_lead_version'").get() as {value:string}|undefined : undefined;
  const bidderRevision = placsp ? db.prepare("SELECT value FROM placsp_meta WHERE key='single_bidder_revision'").get() as {value:string}|undefined : undefined;
  const bidderGeneration = placsp ? db.prepare("SELECT value FROM placsp_meta WHERE key='single_bidder_source_generation'").get() as {value:string}|undefined : undefined;
  const projectedBidder = db.prepare("SELECT value FROM meta WHERE key='case_single_bidder_revision'").get() as {value:string}|undefined;
  const cpvRevision = placsp ? db.prepare("SELECT value FROM placsp_meta WHERE key='procurement_pattern_revision'").get() as {value:string}|undefined : undefined;
  const cpvGeneration = placsp ? db.prepare("SELECT value FROM placsp_meta WHERE key='procurement_pattern_source_generation'").get() as {value:string}|undefined : undefined;
  const cpvVersion = placsp ? db.prepare("SELECT value FROM placsp_meta WHERE key='procurement_pattern_version'").get() as {value:string}|undefined : undefined;
  const projectedCpv = db.prepare("SELECT value FROM meta WHERE key='case_procurement_pattern_revision'").get() as {value:string}|undefined;
  const projectedRevision = db.prepare("SELECT value FROM meta WHERE key='case_procurement_lead_revision'").get() as {value:string}|undefined;
  const revisions = new Map((db.prepare("SELECT key,value FROM meta WHERE key IN ('programme_share_generation','programme_share_revision','case_programme_share_revision','registry_extinction_lead_detector_generation','registry_extinction_lead_revision','registry_extinction_run_status','registry_extinction_recovery_scope','case_registry_extinction_revision','sanction_overlap_generation','sanction_overlap_revision','sanction_overlap_source_marker','sanction_overlap_status','case_sanction_overlap_revision')").all() as {key:string;value:string}[]).map((r)=>[r.key,r.value]));
  const programme = revisions.get('programme_share_generation') === generation?.value ? revisions.get('programme_share_revision') || '' : '';
  const registryStatus = revisions.get('registry_extinction_run_status') || '';
  const bounded = registryStatus === 'evaluated_bounded' || registryStatus === 'bounded_partial';
  const scopeTable = db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='borme_recovery_scope'").get();
  const lastScope = scopeTable ? (db.prepare('SELECT MAX(rowid) AS id FROM borme_recovery_scope').get() as {id:number|null}).id : null;
  const registry = ['evaluated','evaluated_bounded','bounded_partial'].includes(registryStatus) && revisions.get('registry_extinction_lead_detector_generation') === generation?.value ? revisions.get('registry_extinction_lead_revision') || '' : '';
  const attempts = db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='official_attempt'").get();
  const sanctionMarker = attempts ? asNumber((db.prepare("SELECT COALESCE(MAX(id),0) AS n FROM official_attempt WHERE kind='sanctions' AND status='ok'").get() as {n:number}).n) : 0;
  const sanction = revisions.get('sanction_overlap_status') === 'evaluated' && revisions.get('sanction_overlap_generation') === generation?.value ? revisions.get('sanction_overlap_revision') || '' : '';
  const hasTables=(names:string[])=>names.every((name)=>Boolean(db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(name)));
  const intact=(!leadRevision?.value || hasTables(['procurement_legacy_lead','procurement_legacy_lead_item','procurement_legacy_lead_window','procurement_legacy_lead_window_item','case_procurement_lead'])) && (!bidderRevision?.value || hasTables(['single_bidder_pattern','single_bidder_pattern_item','case_single_bidder'])) && (!cpvRevision?.value || hasTables(['procurement_pattern','procurement_pattern_item','procurement_pattern_window','procurement_pattern_window_item','case_procurement_pattern'])) && (!programme || hasTables(['programme_share','programme_share_item'])) && (!registry || hasTables(['registry_extinction_lead']) && (!bounded || hasTables(['borme_recovery_scope','borme_recovery_scope_doc','borme_recovery_match','borme_recovery_snapshot']))) && (!sanction || hasTables(['sanction_overlap','official_sanction','official_attempt','official_snapshot']));
  return intact && tableCount.n === 4 && stale?.value === "0" && Boolean(generation?.value) && generation?.value === projection?.value && version?.value === "authority-year-case-v3" && (leadRevision?.value || '') === (projectedRevision?.value || '') && (!leadRevision?.value || leadVersion?.value === 'title-dir3-90d-v2' && Boolean(sourceGeneration?.value) && sourceGeneration?.value === leadGeneration?.value) && (bidderRevision?.value || '') === (projectedBidder?.value || '') && (!bidderRevision?.value || Boolean(sourceGeneration?.value) && sourceGeneration?.value === bidderGeneration?.value) && (cpvRevision?.value || '') === (projectedCpv?.value || '') && (!cpvRevision?.value || cpvVersion?.value === 'minor-cpv-90d-v2' && Boolean(sourceGeneration?.value) && sourceGeneration?.value === cpvGeneration?.value) && programme === (revisions.get('case_programme_share_revision') || '') && registry === (revisions.get('case_registry_extinction_revision') || '') && (!bounded || String(lastScope) === revisions.get('registry_extinction_recovery_scope')) && sanction === (revisions.get('case_sanction_overlap_revision') || '') && (!revisions.has('sanction_overlap_revision') || String(sanctionMarker) === revisions.get('sanction_overlap_source_marker'));
};
export const listCases = async (page: number, detector: string, selection?: {keys: string[]; exclude: boolean}, scope: string = "review") => {
  if (!(await caseProjectionAvailable())) return null;
  const db = await getDb();
  const selected = caseDetector(detector);
  const actualScope = scope === "context" || scope === "verify" ? scope : "review";
  const clauses: string[] = [actualScope === "review" ? "c.prioridad IN ('alta','normal')" : actualScope === "verify"
    ? "c.prioridad = 'contexto' AND c.calidad IN ('concesion_identificada_relacion_por_comprobar','tipo_y_base_no_verificados','ofertas_y_pares_por_comprobar','objeto_y_ventanas_cpv_por_comprobar')"
    : "c.prioridad = 'contexto' AND c.calidad = 'concesion_identificada'"];
  const params: string[] = [];
  if (selected) { clauses.push("EXISTS (SELECT 1 FROM case_evidence e WHERE e.case_key=c.key AND e.detector=?)"); params.push(selected); }
  if (selection) {
    const keys = [...new Set(selection.keys)];
    if (keys.length > 5000 || keys.some((key) => !/^[a-f0-9]{64}$/.test(key))) throw new Error("invalid case selection");
    if (keys.length === 0 && !selection.exclude) clauses.push("0");
    const groups: string[] = [];
    for (let i = 0; i < keys.length; i += 400) {
      const chunk = keys.slice(i, i + 400);
      groups.push(`c.key ${selection.exclude ? "NOT IN" : "IN"} (${chunk.map(() => "?").join(",")})`);
      params.push(...chunk);
    }
    if (groups.length) clauses.push(`(${groups.join(selection.exclude ? " AND " : " OR ")})`);
  }
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  const total = asNumber((db.prepare(`SELECT COUNT(*) AS n FROM case_record c ${where}`).get(...params) as {n:number}).n);
  const pageSize = 20;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const actualPage = Math.min(page, pages);
  const rows = db.prepare(`SELECT c.* FROM case_record c ${where} ORDER BY CASE c.prioridad WHEN 'alta' THEN 0 WHEN 'normal' THEN 1 ELSE 2 END, c.fecha DESC, c.key LIMIT ? OFFSET ?`)
    .all(...params, pageSize, (actualPage - 1) * pageSize) as Record<string, SQLOutputValue>[];
  return { rows: rows.map(map), total, page: actualPage, pages, pageSize, detector: selected, scope: actualScope };
};
export const getCase = async (key: string) => {
  if (!/^[a-f0-9]{64}$/.test(key) || !(await caseProjectionAvailable())) return null;
  const db = await getDb();
  const row = db.prepare("SELECT * FROM case_record WHERE key=?").get(key) as Record<string, SQLOutputValue> | undefined;
  if (!row) return null;
  const refs = db.prepare("SELECT * FROM case_evidence WHERE case_key=? ORDER BY familia, detector, detector_id").all(key) as Record<string, SQLOutputValue>[];
  const metadata = db.prepare("SELECT key,value FROM meta WHERE key IN ('case_projection_version','case_projection_at','case_projection_sources','case_detector_generation','case_procurement_lead_revision','case_procurement_pattern_revision','case_single_bidder_revision','case_programme_share_revision','case_registry_extinction_revision','case_sanction_overlap_revision')").all() as {key:string;value:string}[];
  const placsp = db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='placsp_meta'").get();
  const placspGeneration = placsp ? db.prepare("SELECT value FROM placsp_meta WHERE key='generado'").get() as {value:string}|undefined : undefined;
  const sourceTable = db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='fuente_observacion'").get();
  const sourceFiles = sourceTable ? plainRows(db.prepare("SELECT archivo,sha256 FROM fuente_observacion ORDER BY archivo").all()) : [];
  const grants = plainRows(db.prepare(`SELECT c.id, c.id_convocatoria, c.codigo_bdns, c.fecha, c.importe, c.titulo,c.beneficiario_nombre,
    CASE WHEN c.codigo_bdns != '' THEN 'https://www.infosubvenciones.es/bdnstrans/GE/es/convocatorias/' || c.codigo_bdns ELSE '' END AS fuente_url
    FROM case_grant g JOIN concesiones c ON c.id=g.concesion_id WHERE g.case_key=? ORDER BY c.fecha,c.id`).all(key)).map((r): Record<string,SQLOutputValue> => ({...r, titulo:redactPersonalIdentifiers(asString(r.titulo)), beneficiario_nombre:redactPersonalIdentifiers(asString(r.beneficiario_nombre))}));
  const minor = asString(row.tipo) === "minor";
  const contractTable = db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='alert_contrato'").get();
  const contractRefs = contractTable ? plainRows(db.prepare(`SELECT DISTINCT a.id,a.expediente,a.lote,a.fecha_contrato,a.url,a.fuente,a.importe_contrato
    FROM case_evidence e JOIN alert_contrato a ON a.id=e.detector_id WHERE e.case_key=? AND e.detector='alert_contrato'`).all(key)) : [];
  const leadMapping = db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='case_procurement_lead'").get();
  if (asString(row.tipo) === 'procurement_lead' && leadMapping) contractRefs.push(...plainRows(db.prepare(`SELECT i.entrada_id,i.expediente,i.lote,i.fecha AS fecha_contrato,i.fecha_tipo,i.fuente,i.url,i.titulo
    FROM case_procurement_lead m JOIN procurement_legacy_lead_item i ON i.lead_key=m.lead_key WHERE m.case_key=? ORDER BY i.fecha,i.entrada_id`).all(key)));
  const leadWindowsTable = db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='procurement_legacy_lead_window'").get();
  const leadWindows = asString(row.tipo) === 'procurement_lead' && leadMapping && leadWindowsTable ? plainRows(db.prepare('SELECT w.* FROM case_procurement_lead m JOIN procurement_legacy_lead_window w ON w.lead_key=m.lead_key WHERE m.case_key=? ORDER BY w.desde,w.window_key').all(key)).map((w): Record<string,SQLOutputValue|string[]>=>({...w,entryIds:db.prepare('SELECT entrada_id FROM procurement_legacy_lead_window_item WHERE window_key=? ORDER BY entrada_id').all(asString(w.window_key)).map((x)=>redactPersonalIdentifiers(asString(x.entrada_id)))})) : [];
  const lineageTable = db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='legacy_minor_lineage'").get();
  const lineage = minor && lineageTable ? plainRows(db.prepare(`SELECT l.original_id,l.restored_id FROM legacy_minor_lineage l
    JOIN case_evidence e ON e.detector_id=l.restored_id WHERE e.case_key=? AND e.detector='alert_contrato'`).all(key)) : [];
  const legacyMetaTable = db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='legacy_minor_meta'").get();
  const legacyMeta = minor && legacyMetaTable ? plainRows(db.prepare("SELECT key,value FROM legacy_minor_meta").all()) : [];
  const piecesTable = db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='alert_contrato_pieza'").get();
  const pieces = minor && piecesTable ? plainRows(db.prepare(`SELECT p.alert_id,p.expediente,p.lote,p.fecha,p.importe,p.titulo,p.url,p.organo
    FROM alert_contrato_pieza p JOIN case_evidence e ON e.detector_id=p.alert_id WHERE e.case_key=? AND e.detector='alert_contrato' ORDER BY p.fecha`).all(key)) : [];
  const sourceRefs: {detector:string; id:number; cve:string; url:string; sample:boolean}[] = [];
  const refConfig = [
    ["alert_borme_sociedad", "fuente_cve", "fuente_url", true],
    ["alert_vinculo", "", "fuente_url", true],
    ["alert_puerta", "fuente_borme", "fuente_url", true],
  ] as const;
  for (const [table, cveColumn, urlColumn, sample] of refConfig) {
    const exists = db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(table);
    if (!exists) continue;
    const columns = new Set((db.prepare(`PRAGMA table_info(${table})`).all() as {name:string}[]).map((r) => r.name));
    const cve = cveColumn && columns.has(cveColumn) ? `a.${cveColumn}` : "''";
    const url = columns.has(urlColumn) ? `a.${urlColumn}` : "''";
    const data = db.prepare(`SELECT DISTINCT a.id, ${cve} AS cve, ${url} AS url FROM case_evidence e JOIN ${table} a ON a.id=e.detector_id WHERE e.case_key=? AND e.detector=?`).all(key,table) as {id:number;cve:string;url:string}[];
    sourceRefs.push(...data.map((r) => ({detector:table,id:r.id,cve:redactPersonalIdentifiers(r.cve ?? ""),url:safePublicUrl(r.url ?? ""),sample})));
  }
  const memberTable = db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='alert_borme_vinculo_miembro'").get();
  const memberColumns = memberTable ? new Set((db.prepare("PRAGMA table_info(alert_borme_vinculo_miembro)").all() as {name:string}[]).map((r) => r.name)) : new Set<string>();
  if (memberColumns.has("fuente_url")) {
    const rows = db.prepare(`SELECT DISTINCT m.alert_id,m.fuente_url FROM case_evidence e
      JOIN case_record c ON c.key=e.case_key JOIN alert_borme_vinculo_miembro m
      ON m.alert_id=e.detector_id AND m.beneficiario_id=c.beneficiario_id
      WHERE e.case_key=? AND e.detector='alert_borme_vinculo'`).all(key) as {alert_id:number;fuente_url:string}[];
    sourceRefs.push(...rows.map((r) => ({detector:"alert_borme_vinculo",id:r.alert_id,cve:"",url:safePublicUrl(r.fuente_url ?? ""),sample:true})));
  }
  const verifiedFacts = plainRows(db.prepare("SELECT * FROM case_qualified_fact WHERE case_key=? ORDER BY grant_id,kind,source_id").all(key));
  const programmeTable = db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='programme_share'").get();
  const programmeEvidence = programmeTable
    ? plainRows(db.prepare(programmeEvidenceSql).all(key)).map((item): Record<string, SQLOutputValue | number[]> => ({
        ...item,
        grantIds: db.prepare("SELECT grant_id FROM programme_share_item WHERE pattern_key=? ORDER BY grant_id")
          .all(asString(item.key)).map((grant) => asNumber(grant.grant_id)),
      }))
    : [];
  const registryTable = db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='registry_extinction_lead'").get();
  const registryEvidence = registryTable ? plainRows(db.prepare("SELECT r.* FROM case_evidence e JOIN registry_extinction_lead r ON r.grant_id=e.concesion_id WHERE e.case_key=? AND e.detector='registry_extinction_lead' ORDER BY r.fecha_publicacion,r.cve").all(key)) : [];
  const sanctionTable = db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='sanction_overlap'").get();
  const sanctionEvidence = sanctionTable ? plainRows(db.prepare("SELECT s.* FROM case_evidence e JOIN sanction_overlap s ON s.grant_id=e.concesion_id WHERE e.case_key=? AND e.detector='sanction_overlap' ORDER BY s.start_date,s.fingerprint").all(key)) : [];
  const bidderTable = db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='case_single_bidder'").get();
  const bidderEvidence = asString(row.tipo) === 'single_bidder' && bidderTable ? plainRows(db.prepare('SELECT p.* FROM case_single_bidder m JOIN single_bidder_pattern p ON p.key=m.pattern_key WHERE m.case_key=?').all(key)).map((p):Record<string,unknown>=>({...p,items:plainRows(db.prepare('SELECT entrada_id,expediente,nif,fecha,ofertas,fuente,url,rol FROM single_bidder_pattern_item WHERE pattern_key=? ORDER BY fecha,entrada_id').all(asString(p.key)))})) : [];
  const cpvTable = db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='case_procurement_pattern'").get();
  const cpvEvidence = asString(row.tipo) === 'procurement_cpv' && cpvTable ? plainRows(db.prepare('SELECT p.* FROM case_procurement_pattern m JOIN procurement_pattern p ON p.key=m.pattern_key WHERE m.case_key=?').all(key)).map((p):Record<string,unknown>=>({...p,items:plainRows(db.prepare('SELECT * FROM procurement_pattern_item WHERE pattern_key=? ORDER BY fecha,entrada_id').all(asString(p.key))),windows:plainRows(db.prepare('SELECT * FROM procurement_pattern_window WHERE pattern_key=? ORDER BY desde,window_key').all(asString(p.key))).map((w):Record<string,unknown>=>({...w,entryIds:db.prepare('SELECT entrada_id FROM procurement_pattern_window_item WHERE window_key=? ORDER BY entrada_id').all(asString(w.window_key)).map((x)=>redactPersonalIdentifiers(asString(x.entrada_id)))}))})) : [];
  const evidence = refs.map((r): CaseEvidence => ({family:asString(r.familia),detector:asString(r.detector),detectorId:asNumber(r.detector_id),grantId:asNumber(r.concesion_id)}));
  return { record: map(row), grants, contractRefs, pieces, lineage, legacyMeta, sourceRefs, verifiedFacts, programmeEvidence, registryEvidence, sanctionEvidence, leadWindows, bidderEvidence, cpvEvidence, evidence, guides: row.tipo === "grant" ? caseGuides(db, evidence) : [], metadata: { ...Object.fromEntries(metadata.map((r) => [r.key,r.value])), placspGeneration: placspGeneration?.value || '', programmeEvidence, registryEvidence, sanctionEvidence, leadWindows, bidderEvidence, cpvEvidence, sourceFiles, buildSha: process.env.FARO_BUILD_SHA || "" } };
};

export const listBeneficiaryCases = async (beneficiaryId: number, page: number, pageSize = 20) => {
  if (!(await caseProjectionAvailable())) return null;
  const db=await getDb();
  const total=asNumber((db.prepare('SELECT COUNT(*) AS n FROM case_record WHERE beneficiario_id=?').get(beneficiaryId) as {n:number}).n);
  const pages=Math.max(1,Math.ceil(total/pageSize));const current=Math.min(page,pages);
  const rows=db.prepare(`SELECT * FROM case_record WHERE beneficiario_id=?
    ORDER BY CASE prioridad WHEN 'alta' THEN 0 WHEN 'normal' THEN 1 ELSE 2 END, fecha DESC,key LIMIT ? OFFSET ?`)
    .all(beneficiaryId,pageSize,(current-1)*pageSize) as Record<string,SQLOutputValue>[];
  return {rows:rows.map(map),total,page:current,pages};
};
