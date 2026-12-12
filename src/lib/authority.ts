import type { SQLOutputValue } from "node:sqlite";
import { asNumber, asString, getDb } from "@/lib/db";
import { fold } from "@/lib/utils";
import { redactPersonalIdentifiers } from "@/lib/redact-identifiers";

type Row = Record<string,SQLOutputValue>;
const ready = async () => {
  const db=await getDb();
  const table=db.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type='table' AND name IN ('authority_stats','authority_top')").get() as {n:number};
  const rows=db.prepare("SELECT key,value FROM meta WHERE key IN ('authority_stats_version','authority_source_generation','source_record_migrated_at')").all() as {key:string;value:string}[];
  const m=new Map(rows.map((r)=>[r.key,r.value]));
  return table.n===2 && m.get('authority_stats_version')==='exact-authority-v3' && Boolean(m.get('source_record_migrated_at')) && m.get('authority_source_generation')===m.get('source_record_migrated_at');
};
const mapAuthority = (r:Row) => ({id:asNumber(r.organismo_id), key:asString(r.source_key), name:redactPersonalIdentifiers(asString(r.organismo)), administration:redactPersonalIdentifiers(asString(r.administracion)),department:redactPersonalIdentifiers(asString(r.departamento)),body:redactPersonalIdentifiers(asString(r.organo)),grants:asNumber(r.n_concesiones),beneficiaries:asNumber(r.n_beneficiarios),cashCount:asNumber(r.n_subvencion),cash:asNumber(r.importe_subvencion),guaranteeCount:asNumber(r.n_garantia),guarantee:asNumber(r.importe_garantia),otherCount:asNumber(r.n_otro),calls:asNumber(r.n_convocatorias),from:asString(r.fecha_min),to:asString(r.fecha_max)});
export type Authority = ReturnType<typeof mapAuthority>;

// The read-only index stays open for the life of the process. Keep its existing
// amount order and fold the displayed agency names once, including the órgano.
let directory: { row: Authority; terms: string[] }[] | undefined;

export const searchAuthorities = async (q: string, page: number) => {
  if (!directory) {
    const rows = await listTerritorialAuthorities();
    if (!rows) return null;
    directory = rows.map(row => ({
      row,
      terms: [...new Set([row.name, row.administration, row.department, row.body].filter(Boolean))].map(fold),
    }));
  }
  const term = q.trim().slice(0, 150);
  const query = fold(term);
  const matches = term ? directory.filter(({ terms }) => query && terms.some(name => name.includes(query))) : directory;
  const total = matches.length;
  const pages = Math.max(1, Math.ceil(total / 20));
  const current = Math.min(page, pages);
  const offset = (current - 1) * 20;
  return {
    rows: matches.slice(offset, offset + 20).map(({ row }) => row),
    total, page: current, pages, q: term, offset, maxCash: matches[0]?.row.cash ?? 0,
  };
};

export const getAuthority = async (key:string,tab:string,page:number) => {
  if (!(await ready())) return null;
  const db=await getDb();
  const raw=db.prepare('SELECT s.*,o.organismo,o.administracion,o.departamento,o.organo FROM authority_stats s JOIN lut_organismo o ON o.id=s.organismo_id WHERE s.source_key=?').get(key) as Row | undefined;
  if (!raw) return {missing:true as const};
  const authority = mapAuthority(raw);
  const id = authority.id;
  const calls = tab === "convocatorias" || (!tab && !authority.grants && authority.calls > 0);
  const total = calls ? authority.calls : authority.grants;
  const pages=Math.max(1,Math.ceil(total/20));const current=Math.min(page,pages);
  const rows=(calls
    ? db.prepare(`WITH selected AS MATERIALIZED (SELECT id,fecha FROM convocatoria WHERE organismo_id=? ORDER BY fecha DESC,id DESC LIMIT 20 OFFSET ?)
        SELECT cv.id,cv.codigo_bdns,cv.fecha,cv.titulo,(SELECT COUNT(*) FROM convocatoria other WHERE other.codigo_bdns=cv.codigo_bdns) AS codigo_count
        FROM selected x JOIN convocatorias cv ON cv.id=x.id ORDER BY x.fecha DESC,x.id DESC`).all(id,(current-1)*20)
    : db.prepare(`WITH selected AS MATERIALIZED (SELECT id,fecha FROM concesion WHERE organismo_id=? ORDER BY fecha DESC,id DESC LIMIT 20 OFFSET ?)
        SELECT c.id,c.fecha,c.importe,c.instrumento,c.codigo_bdns,c.titulo,c.beneficiario_nombre
        FROM selected x JOIN concesiones c ON c.id=x.id ORDER BY x.fecha DESC,x.id DESC`).all(id,(current-1)*20)) as Row[];
  const top=db.prepare('SELECT beneficiario_id AS id,nombre,n,importe FROM authority_top WHERE organismo_id=? ORDER BY rank').all(id) as Row[];
  return {missing:false as const,authority,tab:calls?'convocatorias':'concesiones',total,page:current,pages,
    rows:rows.map((r)=>({id:asNumber(r.id),code:asString(r.codigo_bdns),date:asString(r.fecha),title:redactPersonalIdentifiers(asString(r.titulo)),amount:typeof r.importe==='number'?r.importe:null,instrument:asString(r.instrumento),uniqueCode:asNumber(r.codigo_count) === 1,beneficiary:redactPersonalIdentifiers(asString(r.beneficiario_nombre))})),
    top:top.map((r)=>({id:asNumber(r.id),name:redactPersonalIdentifiers(asString(r.nombre)),count:asNumber(r.n),amount:asNumber(r.importe)}))};
};

export const listTerritorialAuthorities = async () => {
  if (!(await ready())) return null;
  const db = await getDb();
  return db.prepare(`
    SELECT s.*, o.organismo, o.administracion, o.departamento, o.organo
    FROM authority_stats s JOIN lut_organismo o ON o.id=s.organismo_id
    ORDER BY s.importe_subvencion DESC, s.organismo_id
  `).all().map(mapAuthority);
};
