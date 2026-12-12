import { resultPage } from "@/lib/page-number";
import type { SQLInputValue, SQLOutputValue } from "node:sqlite";
import { asNumber, asNumberOrNull, asOptionalString, asString, getDb } from "@/lib/db";
import { amountParam, isoDate, rangeError, type Direction, type Filters, type Vista } from "@/lib/params";
import { fold } from "@/lib/utils";
import { redactPersonalIdentifiers, safePublicUrl } from "@/lib/redact-identifiers";

export const PAGE_SIZE = 20;

const STOP = new Set([
  "de",
  "la",
  "el",
  "los",
  "las",
  "en",
  "y",
  "o",
  "del",
  "al",
  "por",
  "con",
  "una",
  "uno",
  "un",
  "para",
  "que",
  "se",
  "su",
  "sus",
  "the",
]);

type Row = Record<string, SQLOutputValue>;

export type Meta = {
  builtAt: string;
  fechaMin: string | null;
  fechaMax: string | null;
  convFechaMin: string | null;
  convFechaMax: string | null;
  nConvocatorias: number;
  nConcesiones: number;
  nBeneficiarios: number;
  importeTotal: number;
  importeSubvencion: number;
  nSubvencion: number;
  importeGarantia: number;
  nGarantia: number;
  ccaaSinAsignarConv: number;
  ccaaSinAsignarConc: number;
  notaPlazo: string;
};

export type Convocatoria = {
  id: number;
  codigoBdns: string;
  mrr: boolean;
  administracion: string;
  departamento: string;
  organo: string;
  organismo: string;
  fecha: string | null;
  anio: number | null;
  titulo: string;
  tituloCooficial: string;
  urlBases: string;
  ccaa: string;
  sector: string;
  nConcesiones: number;
  importeTotal: number;
  importeSubvencion: number;
  importeGarantia: number;
  nGarantia: number;
};

export type Concesion = {
  id: number;
  idConvocatoria: number | null;
  codigoBdns: string;
  administracion: string;
  departamento: string;
  organo: string;
  organismo: string;
  titulo: string;
  urlBases: string;
  aplicacion: string;
  fecha: string | null;
  anio: number | null;
  nif: string;
  beneficiarioNombre: string;
  tipoBeneficiario: string;
  importe: number | null;
  instrumento: string;
  instrumentoSlug: string;
  ayudaEquivalente: number | null;
  ccaa: string;
  sector: string;
  beneficiarioId: number | null;
  esDuplicado: boolean;
  canonId: number | null;
};

export type Beneficiario = {
  id: number;
  nif: string;
  nombre: string;
  tipo: string;
  nConcesiones: number;
  importeTotal: number;
  nSubvencion: number;
  importeSubvencion: number;
  nGarantia: number;
  importeGarantia: number;
};

export type Page<T> = {
  rows: T[];
  total: number;
  page: number;
  pageSize: number;
};

export type Facets = {
  ccaa: string[];
  sectores: string[];
  tipos: string[];
  instrumentos: { slug: string; label: string }[];
  organismos: string[];
};

export type StatPoint = { label: string; n: number; importe: number };
export type YearPoint = { anio: number; n: number; importe: number };

const queryAll = async (sql: string, params: SQLInputValue[] = []) => {
  const db = await getDb();
  return db.prepare(sql).all(...params) as Row[];
};

const queryGet = async (sql: string, params: SQLInputValue[] = []) => {
  const db = await getDb();
  return (db.prepare(sql).get(...params) as Row | undefined) ?? null;
};

const toFts = (value: string) => {
  const tokens = fold(value)
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length >= 2 && !STOP.has(token))
    .slice(0, 6);
  if (tokens.length === 0) {
    return null;
  }
  return tokens.map((token) => `"${token}"*`).join(" AND ");
};

export const hasSearchTerms = (value: string) => toFts(value) !== null;

export const searchHint = (query: string) =>
  query && !hasSearchTerms(query)
    ? "Prueba con un término de al menos dos caracteres. El buscador omite palabras frecuentes como «de» o «la»."
    : undefined;

const directionSql = (dir: Direction) => {
  if (dir === "asc") {
    return "ASC";
  }
  return "DESC";
};

const publicText = (value: SQLOutputValue) => redactPersonalIdentifiers(asString(value));

const mapConvocatoria = (row: Row): Convocatoria => ({
  id: asNumber(row.id),
  codigoBdns: asString(row.codigo_bdns),
  mrr: asNumber(row.mrr) === 1,
  administracion: publicText(row.administracion),
  departamento: publicText(row.departamento),
  organo: publicText(row.organo),
  organismo: publicText(row.organismo),
  fecha: asOptionalString(row.fecha),
  anio: asNumberOrNull(row.anio),
  titulo: publicText(row.titulo),
  tituloCooficial: publicText(row.titulo_cooficial),
  urlBases: safePublicUrl(asString(row.url_bases)),
  ccaa: asString(row.ccaa),
  sector: asString(row.sector),
  nConcesiones: asNumber(row.n_concesiones),
  importeTotal: asNumber(row.importe_total),
  importeSubvencion: asNumber(row.importe_subvencion ?? row.importe_total),
  importeGarantia: asNumber(row.importe_garantia ?? 0),
  nGarantia: asNumber(row.n_garantia ?? 0),
});

const mapConcesion = (row: Row): Concesion => ({
  id: asNumber(row.id),
  idConvocatoria: asNumberOrNull(row.id_convocatoria),
  codigoBdns: asString(row.codigo_bdns),
  administracion: publicText(row.administracion),
  departamento: publicText(row.departamento),
  organo: publicText(row.organo),
  organismo: publicText(row.organismo),
  titulo: publicText(row.titulo),
  urlBases: safePublicUrl(asString(row.url_bases)),
  aplicacion: publicText(row.aplicacion),
  fecha: asOptionalString(row.fecha),
  anio: asNumberOrNull(row.anio),
  nif: publicText(row.nif),
  beneficiarioNombre: publicText(row.beneficiario_nombre),
  tipoBeneficiario: asString(row.tipo_beneficiario),
  importe: asNumberOrNull(row.importe),
  instrumento: publicText(row.instrumento),
  instrumentoSlug: asString(row.instrumento_slug),
  ayudaEquivalente: asNumberOrNull(row.ayuda_equivalente),
  ccaa: asString(row.ccaa),
  sector: asString(row.sector),
  beneficiarioId: asNumberOrNull(row.beneficiario_id),
  esDuplicado: asNumber(row.es_duplicado ?? 0) === 1,
  canonId: asNumberOrNull(row.canon_id ?? null),
});

const mapBeneficiario = (row: Row): Beneficiario => ({
  id: asNumber(row.id),
  nif: publicText(row.nif),
  nombre: publicText(row.nombre),
  tipo: asString(row.tipo),
  nConcesiones: asNumber(row.n_concesiones),
  importeTotal: asNumber(row.importe_total),
  nSubvencion: asNumber(row.n_subvencion ?? row.n_concesiones),
  importeSubvencion: asNumber(row.importe_subvencion ?? row.importe_total),
  nGarantia: asNumber(row.n_garantia ?? 0),
  importeGarantia: asNumber(row.importe_garantia ?? 0),
});

export const getMeta = async (): Promise<Meta> => {
  const rows = await queryAll("SELECT key, value FROM meta");
  const map = new Map(rows.map((row) => [asString(row.key), asString(row.value)]));
  const num = (key: string) => Number(map.get(key) ?? 0);
  return {
    builtAt: map.get("built_at") ?? "",
    fechaMin: map.get("fecha_min") || null,
    fechaMax: map.get("fecha_max") || null,
    convFechaMin: map.get("conv_fecha_min") || null,
    convFechaMax: map.get("conv_fecha_max") || null,
    nConvocatorias: num("n_convocatorias"),
    nConcesiones: num("n_concesiones"),
    nBeneficiarios: num("n_beneficiarios"),
    importeTotal: num("importe_total"),
    importeSubvencion: num("importe_subvencion"),
    nSubvencion: num("n_subvencion"),
    importeGarantia: num("importe_garantia"),
    nGarantia: num("n_garantia"),
    ccaaSinAsignarConv: num("ccaa_sin_asignar_conv"),
    ccaaSinAsignarConc: num("ccaa_sin_asignar_conc"),
    notaPlazo: map.get("nota_plazo") ?? "",
  };
};

export const getFacets = async (): Promise<Facets> => {
  const [ccaa, sectores, tipos, instrumentos, organismos] = await Promise.all([
    queryAll("SELECT ccaa AS label FROM stats_ccaa WHERE ambito = 'todos' GROUP BY ccaa"),
    queryAll(
      "SELECT sector AS label, SUM(n) AS n FROM stats_sector WHERE ambito = 'todos' GROUP BY sector ORDER BY n DESC",
    ),
    queryAll(
      "SELECT tipo AS label, SUM(n) AS n FROM stats_tipo WHERE ambito = 'todos' GROUP BY tipo ORDER BY n DESC",
    ),
    queryAll("SELECT slug, instrumento AS label, n FROM stats_instrumento ORDER BY n DESC"),
    queryAll("SELECT nombre FROM facet_organismo ORDER BY n DESC, nombre LIMIT 400"),
  ]);
  return {
    ccaa: ccaa.map((row) => publicText(row.label)).filter(Boolean),
    sectores: sectores.map((row) => publicText(row.label)).filter(Boolean),
    tipos: tipos.map((row) => publicText(row.label)).filter(Boolean),
    instrumentos: instrumentos.map((row) => ({
      slug: asString(row.slug),
      label: publicText(row.label),
    })),
    organismos: organismos.map((row) => publicText(row.nombre)).filter(Boolean),
  };
};

const pushFilter = (
  clauses: string[],
  params: SQLInputValue[],
  sql: string,
  value: SQLInputValue | null,
) => {
  if (value === null || value === "") {
    return;
  }
  clauses.push(sql);
  params.push(value);
};

const orderBy = (expr: string, dir: Direction, idExpr: string) =>
  `${expr} ${directionSql(dir)}, ${idExpr} DESC`;

const emptyPage = <T,>(pageSize: number): Page<T> => ({
  rows: [],
  total: 0,
  page: 1,
  pageSize,
});

const labelId = async (table: string, nombre: string) => {
  const row = await queryGet(`SELECT id FROM ${table} WHERE nombre = ?`, [nombre]);
  if (!row) {
    return null;
  }
  return asNumber(row.id);
};

const slugId = async (slug: string) => {
  const row = await queryGet("SELECT id FROM lut_instrumento WHERE slug = ?", [slug]);
  if (!row) {
    return null;
  }
  return asNumber(row.id);
};

const hydrate = async (view: string, ids: number[]) => {
  if (ids.length === 0) {
    return [];
  }
  const marks = ids.map(() => "?").join(", ");
  const rows = await queryAll(`SELECT * FROM ${view} WHERE id IN (${marks})`, ids);
  const byId = new Map(rows.map((row) => [asNumber(row.id), row]));
  const ordered: Row[] = [];
  for (const id of ids) {
    const row = byId.get(id);
    if (row) {
      ordered.push(row);
    }
  }
  return ordered;
};

// Old indexes still hide heuristic matches from their published totals and view.
const usesDistinctSourceIds = async () => {
  const row = await queryGet("SELECT value FROM meta WHERE key = 'source_record_policy'");
  return asString(row?.value ?? null) === "distinct_id_v1";
};

const whereSql = (clauses: string[]) => {
  if (clauses.length === 0) {
    return "";
  }
  return `WHERE ${clauses.join(" AND ")}`;
};

// Dashboard totals group by the displayed label, detectors by the full
// normalized name, and the free text box deliberately searches by prefix.
const filteredSource = (
  table: "convocatoria" | "concesion",
  filters: Filters,
  clauses: string[],
  params: SQLInputValue[],
) => {
  if (!filters.organismoExacto && !filters.organismoNormalizado && !filters.organismo) {
    return `FROM ${table} c`;
  }
  if (filters.organismoExacto) {
    clauses.push("issuer.organismo = ?");
    params.push(filters.organismoExacto);
  }
  if (filters.organismoNormalizado) {
    clauses.push("issuer.organismo_norm = ?");
    params.push(fold(filters.organismoNormalizado) || null);
  }
  if (filters.organismo) {
    const prefix = fold(filters.organismo);
    clauses.push("issuer.organismo_norm LIKE ?");
    params.push(prefix ? `${prefix}%` : null);
  }
  // Keep SQLite on the issuer index. Starting at the instrument instead
  // can scan millions of grants for a single agency's indicator.
  // With a text search, let SQLite read FTS hits once before joining issuers.
  const join = table === "concesion" && !filters.q ? "CROSS JOIN" : "JOIN";
  return `FROM lut_organismo issuer ${join} ${table} c ON c.organismo_id = issuer.id`;
};

export const searchConvocatorias = async (
  filters: Filters,
  pageSize = PAGE_SIZE,
): Promise<Page<Convocatoria>> => {
  const fts = toFts(filters.q);
  if ((filters.q && !fts) || rangeError(filters)) return emptyPage(pageSize);
  const clauses: string[] = [];
  const params: SQLInputValue[] = [];
  if (filters.ccaa) {
    const id = await labelId("lut_ccaa", filters.ccaa);
    if (id === null) {
      return emptyPage(pageSize);
    }
    clauses.push("c.ccaa_id = ?");
    params.push(id);
  }
  if (filters.sector) {
    const id = await labelId("lut_sector", filters.sector);
    if (id === null) {
      return emptyPage(pageSize);
    }
    clauses.push("c.sector_id = ?");
    params.push(id);
  }
  let from = filteredSource("convocatoria", filters, clauses, params);
  pushFilter(clauses, params, "c.fecha >= ?", isoDate(filters.desde));
  pushFilter(clauses, params, "c.fecha <= ?", isoDate(filters.hasta));
  pushFilter(clauses, params, "c.importe_total >= ?", amountParam(filters.importeMin));
  pushFilter(clauses, params, "c.importe_total <= ?", amountParam(filters.importeMax));
  if (filters.mrr) {
    clauses.push("c.mrr = 1");
  }
  if (fts) {
    from += " JOIN conv_fts ON conv_fts.rowid = c.id";
    clauses.unshift("conv_fts MATCH ?");
    params.unshift(fts);
  }
  let sortFrom = from;
  let sortExpr = "c.fecha";
  if (filters.sort === "titulo") {
    sortExpr = "c.titulo";
  } else if (filters.sort === "importe") {
    sortExpr = "c.importe_total";
  } else if (filters.sort === "concesiones") {
    sortExpr = "c.n_concesiones";
  } else if (filters.sort === "organismo") {
    sortExpr = "o.organismo";
    sortFrom = `${from} JOIN lut_organismo o ON o.id = c.organismo_id`;
  }
  const where = whereSql(clauses);
  const unfiltered = !fts && clauses.length === 0;
  const total = unfiltered
    ? (await getMeta()).nConvocatorias
    : asNumber((await queryGet(`SELECT COUNT(*) AS n ${from} ${where}`, params))?.n ?? 0);
  const page = resultPage(filters.page, total, pageSize);
  const idRows = await queryAll(
    `SELECT c.id ${sortFrom} ${where} ORDER BY ${orderBy(sortExpr, filters.dir, "c.id")} LIMIT ? OFFSET ?`,
    [...params, pageSize, (page - 1) * pageSize],
  );
  const ids = idRows.map((row) => asNumber(row.id));
  const rows = await hydrate("convocatorias", ids);
  return { rows: rows.map(mapConvocatoria), total, page, pageSize };
};

type ConcessionScope = {
  beneficiarioId?: number;
  convocatoriaId?: number;
};

export const searchConcesiones = async (
  filters: Filters,
  scope: ConcessionScope = {},
  pageSize = PAGE_SIZE,
): Promise<Page<Concesion>> => {
  const fts = toFts(filters.q);
  if ((filters.q && !fts) || rangeError(filters)) return emptyPage(pageSize);
  const clauses: string[] = [];
  const params: SQLInputValue[] = [];
  if (filters.ccaa) {
    const id = await labelId("lut_ccaa", filters.ccaa);
    if (id === null) {
      return emptyPage(pageSize);
    }
    clauses.push("c.ccaa_id = ?");
    params.push(id);
  }
  if (filters.sector) {
    const id = await labelId("lut_sector", filters.sector);
    if (id === null) {
      return emptyPage(pageSize);
    }
    clauses.push("c.sector_id = ?");
    params.push(id);
  }
  if (filters.tipo) {
    const id = await labelId("lut_tipo", filters.tipo);
    if (id === null) {
      return emptyPage(pageSize);
    }
    clauses.push("c.tipo_id = ?");
    params.push(id);
  }
  if (filters.instrumento) {
    const id = await slugId(filters.instrumento);
    if (id === null) {
      return emptyPage(pageSize);
    }
    clauses.push("c.instrumento_id = ?");
    params.push(id);
  }
  const from = filteredSource("concesion", filters, clauses, params);
  pushFilter(clauses, params, "c.fecha >= ?", isoDate(filters.desde));
  pushFilter(clauses, params, "c.fecha <= ?", isoDate(filters.hasta));
  pushFilter(clauses, params, "c.importe >= ?", amountParam(filters.importeMin));
  pushFilter(clauses, params, "c.importe <= ?", amountParam(filters.importeMax));
  if (filters.muestraEstadistica) {
    // Same NIF population as build_estadistica, including blank identifiers.
    clauses.push(`EXISTS (SELECT 1 FROM lut_persona sample WHERE sample.id = c.persona_id
      AND (sample.nif = '' OR substr(sample.nif, 1, 1) NOT IN ('P', 'Q', 'S', 'R', 'G')))`);
  }
  if (scope.beneficiarioId) {
    clauses.push("c.beneficiario_id = ?");
    params.push(scope.beneficiarioId);
  }
  if (scope.convocatoriaId) {
    clauses.push("c.id_convocatoria = ?");
    params.push(scope.convocatoriaId);
  }
  const unfiltered = !fts && clauses.length === 0;
  if (!(await usesDistinctSourceIds())) {
    const table = await queryGet("SELECT 1 AS n FROM sqlite_master WHERE type = 'table' AND name = 'concesion_dup'");
    if (table) clauses.push("NOT EXISTS (SELECT 1 FROM concesion_dup d WHERE d.concesion_id = c.id)");
  }
  if (fts) {
    clauses.unshift(
      `(c.beneficiario_id IN (SELECT rowid FROM ben_fts WHERE ben_fts MATCH ?)
        OR c.id_convocatoria IN (SELECT rowid FROM conv_fts WHERE conv_fts MATCH ?))`,
    );
    params.unshift(fts, fts);
  }
  let sortFrom = from;
  let sortExpr = "c.fecha";
  if (filters.sort === "importe") {
    sortExpr = "c.importe";
  } else if (filters.sort === "beneficiario") {
    const aliases = await queryGet("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'concesion_alias'");
    sortExpr = aliases ? "COALESCE(a.nombre, p.nombre)" : "p.nombre";
    sortFrom = `${from} JOIN lut_persona p ON p.id = c.persona_id`;
    if (aliases) sortFrom += " LEFT JOIN concesion_alias a ON a.concesion_id = c.id";
  } else if (filters.sort === "titulo") {
    sortExpr = "cv.titulo";
    sortFrom = `${from} LEFT JOIN convocatoria cv ON cv.id = c.id_convocatoria`;
  } else if (filters.sort === "organismo") {
    sortExpr = "o.organismo";
    sortFrom = `${from} JOIN lut_organismo o ON o.id = c.organismo_id`;
  }
  const where = whereSql(clauses);
  const total = unfiltered
    ? (await getMeta()).nConcesiones
    : asNumber((await queryGet(`SELECT COUNT(*) AS n ${from} ${where}`, params))?.n ?? 0);
  const page = resultPage(filters.page, total, pageSize);
  const idRows = await queryAll(
    `SELECT c.id ${sortFrom} ${where} ORDER BY ${orderBy(sortExpr, filters.dir, "c.id")} LIMIT ? OFFSET ?`,
    [...params, pageSize, (page - 1) * pageSize],
  );
  const ids = idRows.map((row) => asNumber(row.id));
  const rows = await hydrate("concesiones", ids);
  return { rows: rows.map(mapConcesion), total, page, pageSize };
};

export const searchBeneficiarios = async (
  filters: Filters,
  pageSize = PAGE_SIZE,
): Promise<Page<Beneficiario>> => {
  const fts = toFts(filters.q);
  if (filters.q && !fts) return emptyPage(pageSize);
  const clauses: string[] = [];
  const params: SQLInputValue[] = [];
  if (filters.tipo) {
    const id = await labelId("lut_tipo", filters.tipo);
    if (id === null) {
      return emptyPage(pageSize);
    }
    clauses.push("b.tipo_id = ?");
    params.push(id);
  }
  let from = "FROM beneficiario b";
  if (fts) {
    from = "FROM beneficiario b JOIN ben_fts ON ben_fts.rowid = b.id";
    clauses.unshift("ben_fts MATCH ?");
    params.unshift(fts);
  }
  if (filters.ccaa) {
    const id = await labelId("lut_ccaa", filters.ccaa);
    if (id === null) {
      return emptyPage(pageSize);
    }
    clauses.push(
      "b.id IN (SELECT beneficiario_id FROM concesion WHERE ccaa_id = ? AND beneficiario_id IS NOT NULL)",
    );
    params.push(id);
  }
  let sortFrom = from;
  let sortExpr = "b.importe_total";
  if (filters.sort === "concesiones") {
    sortExpr = "b.n_concesiones";
  } else if (filters.sort === "nombre") {
    sortExpr = "p.nombre";
    sortFrom = `${from} JOIN lut_persona p ON p.id = b.persona_id`;
  }
  const where = whereSql(clauses);
  const unfiltered = !fts && !filters.tipo && !filters.ccaa;
  const total = unfiltered
    ? (await getMeta()).nBeneficiarios
    : asNumber((await queryGet(`SELECT COUNT(*) AS n ${from} ${where}`, params))?.n ?? 0);
  const page = resultPage(filters.page, total, pageSize);
  const idRows = await queryAll(
    `SELECT b.id ${sortFrom} ${where} ORDER BY ${orderBy(sortExpr, filters.dir, "b.id")} LIMIT ? OFFSET ?`,
    [...params, pageSize, (page - 1) * pageSize],
  );
  const ids = idRows.map((row) => asNumber(row.id));
  const rows = await hydrate("beneficiarios", ids);
  return { rows: rows.map(mapBeneficiario), total, page, pageSize };
};

export const getConvocatoria = async (codigo: string) => {
  const row = await queryGet(
    `SELECT * FROM convocatorias
     WHERE codigo_bdns = ?
     ORDER BY n_concesiones DESC, id DESC
     LIMIT 1`,
    [codigo],
  );
  if (!row) {
    return null;
  }
  const duplicates = asNumber(
    (await queryGet("SELECT COUNT(*) AS n FROM convocatorias WHERE codigo_bdns = ?", [codigo]))?.n ?? 1,
  );
  return { convocatoria: mapConvocatoria(row), duplicates };
};

export const getConcesion = async (id: number) => {
  const row = await queryGet("SELECT * FROM concesiones WHERE id = ?", [id]);
  if (row) {
    return mapConcesion(row);
  }
  try {
    const raw = await queryGet("SELECT * FROM concesiones_brutas WHERE id = ?", [id]);
    if (!raw) {
      return null;
    }
    return mapConcesion(raw);
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message.includes("no such table") || message.includes("no such view")) {
      return null;
    }
    throw error;
  }
};

export const getPossibleMatchingGrants = async (id: number) => {
  if (!(await usesDistinctSourceIds())) return [];
  const table = await queryGet("SELECT 1 AS n FROM sqlite_master WHERE type = 'table' AND name = 'concesion_dup'");
  if (!table) return [];
  const rows = await queryAll(`SELECT concesion_id AS id FROM concesion_dup
    WHERE canon_id = COALESCE((SELECT canon_id FROM concesion_dup WHERE concesion_id = ?), ?)
    UNION SELECT COALESCE((SELECT canon_id FROM concesion_dup WHERE concesion_id = ?), ?) AS id
    ORDER BY id LIMIT 21`, [id, id, id, id]);
  return rows.map((row) => asNumber(row.id)).filter((other) => other !== id).slice(0, 20);
};

export const getBeneficiario = async (id: number) => {
  const row = await queryGet("SELECT * FROM beneficiarios WHERE id = ?", [id]);
  if (!row) {
    return null;
  }
  const duplicateTable = !(await usesDistinctSourceIds()) && await queryGet("SELECT 1 AS n FROM sqlite_master WHERE type = 'table' AND name = 'concesion_dup'");
  const skipDup = duplicateTable ? "AND NOT EXISTS (SELECT 1 FROM concesion_dup d WHERE d.concesion_id = concesion.id)" : "";
  const skipDupAlias = duplicateTable ? "AND NOT EXISTS (SELECT 1 FROM concesion_dup d WHERE d.concesion_id = c.id)" : "";
  const years = await queryAll(
    `SELECT anio, COUNT(*) AS n, COALESCE(SUM(importe), 0) AS importe
     FROM concesion
     WHERE beneficiario_id = ? AND anio IS NOT NULL
     ${skipDup}
     GROUP BY anio
     ORDER BY anio`,
    [id],
  );
  const territorios = await queryAll(
    `SELECT ca.nombre AS label, COUNT(*) AS n, COALESCE(SUM(c.importe), 0) AS importe
     FROM concesion c
     JOIN lut_ccaa ca ON ca.id = c.ccaa_id
     WHERE c.beneficiario_id = ?
     ${skipDupAlias}
     GROUP BY ca.nombre
     ORDER BY importe DESC
     LIMIT 8`,
    [id],
  );
  const aliasTable = await queryGet("SELECT 1 AS n FROM sqlite_master WHERE type = 'table' AND name = 'beneficiario_alias'");
  const aliases = aliasTable ? await queryAll(`SELECT a.nombre, a.n_concesiones, a.fecha_min, a.fecha_max
    FROM beneficiario_alias a JOIN beneficiario b ON b.persona_id = a.persona_id
    WHERE b.id = ? ORDER BY a.n_concesiones DESC, a.nombre COLLATE BINARY`, [id]) : [];
  const bormeAliasTable = await queryGet("SELECT 1 AS n FROM sqlite_master WHERE type = 'table' AND name = 'borme_alias_match'");
  const bormeAliases = bormeAliasTable ? await queryAll('SELECT nombre,registro_key,fecha_min,fecha_max FROM borme_alias_match WHERE beneficiario_id=? ORDER BY nombre,registro_key',[id]) : [];
  return {
    beneficiario: mapBeneficiario(row),
    aliases: aliases.map((alias) => ({ nombre: publicText(alias.nombre), n: asNumber(alias.n_concesiones), desde: asString(alias.fecha_min), hasta: asString(alias.fecha_max) })),
    bormeAliases: bormeAliases.map((alias) => ({nombre:publicText(alias.nombre),registro:publicText(alias.registro_key),desde:asString(alias.fecha_min),hasta:asString(alias.fecha_max)})),
    years: years.map((item) => ({
      anio: asNumber(item.anio),
      n: asNumber(item.n),
      importe: asNumber(item.importe),
    })),
    territorios: territorios.map((item) => ({
      label: asString(item.label),
      n: asNumber(item.n),
      importe: asNumber(item.importe),
    })),
  };
};

export const getDashboard = async (vista: Vista) => {
  const meta = await getMeta();
  const [anios, ccaa, organismos, sectores, instrumentos, tipos, top] = await Promise.all([
    queryAll("SELECT anio, n, importe FROM stats_anio WHERE ambito = ? ORDER BY anio", [vista]),
    queryAll("SELECT ccaa AS label, n, importe FROM stats_ccaa WHERE ambito = ? ORDER BY importe DESC", [vista]),
    queryAll(
      "SELECT organismo AS label, n, importe FROM stats_organismo WHERE ambito = ? ORDER BY importe DESC",
      [vista],
    ),
    queryAll("SELECT sector AS label, n, importe FROM stats_sector WHERE ambito = ? ORDER BY importe DESC", [vista]),
    queryAll("SELECT instrumento AS label, slug, n, importe FROM stats_instrumento ORDER BY importe DESC"),
    queryAll("SELECT tipo AS label, n, importe FROM stats_tipo WHERE ambito = ? ORDER BY importe DESC", [vista]),
    queryAll(
      `SELECT beneficiario_id, nombre, nif, tipo, n, importe
       FROM stats_top_beneficiario WHERE ambito = ? ORDER BY importe DESC`,
      [vista],
    ),
  ]);
  const point = (row: Row): StatPoint => ({
    label: publicText(row.label),
    n: asNumber(row.n),
    importe: asNumber(row.importe),
  });
  return {
    meta,
    anios: anios.map(
      (row): YearPoint => ({
        anio: asNumber(row.anio),
        n: asNumber(row.n),
        importe: asNumber(row.importe),
      }),
    ),
    ccaa: ccaa.map(point),
    organismos: organismos.map(point),
    sectores: sectores.map(point),
    instrumentos: instrumentos.map((row) => ({ ...point(row), slug: asString(row.slug) })),
    tipos: tipos.map(point),
    top: top.map((row) => ({
      id: asNumber(row.beneficiario_id),
      nombre: publicText(row.nombre),
      nif: publicText(row.nif),
      tipo: asString(row.tipo),
      n: asNumber(row.n),
      importe: asNumber(row.importe),
    })),
  };
};
