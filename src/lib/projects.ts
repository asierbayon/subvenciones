import type { DatabaseSync, SQLOutputValue } from "node:sqlite";
import { asNumber, asNumberOrNull, asString, getDb } from "@/lib/db";
import { parseFilters, amountParam, type SearchParams } from "@/lib/params";
import { redactPersonalIdentifiers } from "@/lib/redact-identifiers";
import { fold } from "@/lib/utils";

export const projectReasons = {
  oficial: "Finalidad 20 de la BDNS",
  organismo: "Órgano de cooperación",
  titulo: "Cooperación en el título",
  lugar: "País y tema o actividad",
  actividad: "Actividad y tema en el título",
};
export const grantGroups = {
  varias: "Varias ayudas a una entidad",
  registradas: "Con subvenciones",
  pendientes: "Sin concesiones en el archivo",
};
export const projectOrders = {
  destacadas: "Destacadas",
  importe: "Mayor importe concedido",
  fecha: "Última concesión",
};
const pageSize = 15;

const ready = (db: DatabaseSync) => Boolean(db.prepare(`SELECT 1 FROM meta
  WHERE key='project_index_v1' AND value=(SELECT value FROM meta WHERE key='built_at')
  AND EXISTS (SELECT 1 FROM sqlite_master WHERE name='project_call' AND type='table')`).get());

type Row = Record<string, SQLOutputValue>;
const list = (value: SQLOutputValue): string[] => JSON.parse(asString(value)).map(redactPersonalIdentifiers);
const evidence = (row: Row) => ({
  basis: row.basis as keyof typeof projectReasons,
  countries: list(row.countries),
  topics: list(row.topics),
  terms: list(row.terms),
  official: asNumber(row.official),
  grants: asNumber(row.grants),
});
export type ProjectEvidence = ReturnType<typeof evidence>;

export async function projectEvidence(id: number) {
  const db = await getDb();
  if (!ready(db)) return null;
  const row = db.prepare("SELECT basis,countries,topics,terms,official,grants FROM project_call WHERE call_id=?").get(id);
  return row ? evidence(row) : null;
}

export async function featuredProjects() {
  const db = await getDb();
  if (!ready(db)) return [];
  return db.prepare(`SELECT v.codigo_bdns,v.titulo,p.grants,p.cents,p.countries FROM project_call p
    CROSS JOIN convocatoria v ON v.id=p.call_id
    WHERE p.grants>1 AND p.recipients=1 AND p.cents>0
      AND json_array_length(p.countries)>0 AND json_array_length(p.topics)>=2
      AND v.codigo_bdns!='' AND v.titulo!=''
    ORDER BY p.cents DESC, p.call_id LIMIT 3`).all().map(row => ({
      code: asString(row.codigo_bdns),
      title: redactPersonalIdentifiers(asString(row.titulo)),
      grants: asNumber(row.grants),
      countries: list(row.countries),
      amount: asNumber(row.cents) / 100,
    }));
}

function facets(db: DatabaseSync, field: "countries" | "topics") {
  return db.prepare(`SELECT DISTINCT j.value FROM project_call p, json_each(p.${field}) j`).all()
    .map(row => asString(row.value)).sort((a,b) => a.localeCompare(b,"es"));
}

function grantDetails(db: DatabaseSync, call: number) {
  return db.prepare(`SELECT id,beneficiario_nombre,beneficiario_id,fecha,importe FROM concesiones
    WHERE id_convocatoria=? AND instrumento_slug='subvencion'
    ORDER BY importe DESC, id LIMIT 3`).all(call).map(row => ({
    id: asNumber(row.id),
    recipient: redactPersonalIdentifiers(asString(row.beneficiario_nombre)),
    recipientId: asNumberOrNull(row.beneficiario_id),
    date: asString(row.fecha),
    amount: asNumberOrNull(row.importe),
  }));
}

export async function searchProjects(params: SearchParams) {
  const db = await getDb();
  if (!ready(db)) return null;
  const countries = facets(db, "countries");
  const topics = facets(db, "topics");
  const { q, importeMin, page } = parseFilters(params, "");
  const choice = (name: string, values: string[]) => {
    const value = params[name];
    return typeof value === "string" && values.includes(value) ? value : "";
  };
  const minimum = amountParam(importeMin);
  const filters = {
    q: q.slice(0, 120),
    pais: choice("pais", [...countries, "sin-pais"]),
    tema: choice("tema", topics),
    origen: choice("origen", Object.keys(projectReasons)),
    ayudas: choice("ayudas", Object.keys(grantGroups)),
    min: minimum != null && minimum >= 0 ? importeMin : "",
    orden: choice("orden", Object.keys(projectOrders)) || "destacadas",
  };
  const conditions: string[] = [];
  const args: (number | string)[] = [];
  const where = (sql: string, ...values: (number | string)[]) => {
    conditions.push(sql);
    args.push(...values);
  };
  for (const word of new Set(fold(filters.q).toLowerCase().split(" ").filter(Boolean))) {
    where("instr(p.search, ?) > 0", word);
  }
  if (filters.pais === "sin-pais") where("json_array_length(p.countries)=0");
  else if (filters.pais) where("? IN (SELECT value FROM json_each(p.countries))", filters.pais);
  if (filters.tema) where("? IN (SELECT value FROM json_each(p.topics))", filters.tema);
  if (filters.origen) where("p.basis=?", filters.origen);
  if (filters.ayudas === "varias") where("p.grants>1 AND p.recipients=1");
  if (filters.ayudas === "registradas") where("p.grants>0");
  if (filters.ayudas === "pendientes") where("p.grants=0");
  if (filters.min && minimum != null) where("p.cents>=?", Math.round(minimum * 100));
  const predicate = conditions.length ? "WHERE " + conditions.join(" AND ") : "";
  const totals = db.prepare(`SELECT count(*) AS calls, sum(p.grants) AS grants, sum(p.cents) AS cents,
    count(*) FILTER (WHERE p.grants=0) AS pending FROM project_call p ${predicate}`).get(...args)!;
  const pages = Math.max(1, Math.ceil(asNumber(totals.calls) / pageSize));
  const current = Math.min(page, pages);
  const order = filters.orden === "fecha" ? "p.latest DESC" : filters.orden === "importe" ? "p.cents DESC" :
    `(p.recipients=1 AND json_array_length(p.countries)>0 AND json_array_length(p.topics)>=2) DESC,
     (p.recipients=1 AND json_array_length(p.topics)>0) DESC, p.cents DESC`;
  // Select a page before joining the much larger archive. Each call contributes once.
  const rows = db.prepare(`WITH picked AS MATERIALIZED (
      SELECT p.call_id FROM project_call p ${predicate}
      ORDER BY ${order}, p.call_id DESC LIMIT ? OFFSET ?
    )
    SELECT p.call_id,p.basis,p.countries,p.topics,p.terms,p.official,p.grants,
      p.recipients,p.cents,v.codigo_bdns,v.titulo,v.titulo_cooficial,v.organismo,v.organo
    FROM picked JOIN project_call p ON p.call_id=picked.call_id JOIN convocatorias v ON v.id=p.call_id
    ORDER BY ${order}, p.call_id DESC`).all(...args, pageSize, (current-1)*pageSize)
    .map(row => ({
      ...evidence(row),
      id: asNumber(row.call_id),
      code: asString(row.codigo_bdns),
      title: redactPersonalIdentifiers(asString(row.titulo) || asString(row.titulo_cooficial)),
      authority: redactPersonalIdentifiers(asString(row.organo) || asString(row.organismo)),
      recipients: asNumber(row.recipients),
      cents: asNumberOrNull(row.cents),
      details: grantDetails(db, asNumber(row.call_id)),
    }));
  return {
    filters, countries, topics, rows, pages, current,
    total: asNumber(totals.calls), grants: asNumber(totals.grants),
    cents: asNumberOrNull(totals.cents), pending: asNumber(totals.pending),
  };
}
export type ProjectResults = NonNullable<Awaited<ReturnType<typeof searchProjects>>>;
