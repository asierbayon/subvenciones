import { redactPersonalIdentifiers } from "@/lib/redact-identifiers";
import type { SQLInputValue, SQLOutputValue } from "node:sqlite";
import { asNumber, asNumberOrNull, asString, getDb } from "@/lib/db";
import { fold } from "@/lib/utils";
import { pageOffset, parsePageNumber } from "@/lib/page-number";
import { grantPatternExplanation, politicalNameExplanation } from "@/lib/evidence-quality";

export const ALERT_PAGE_SIZE = 15;

export type AlertSearch = Record<string, string | string[] | undefined>;

export type AlertFilters = {
  ccaa: string;
  organismo: string;
  anio: string;
  tipo: string;
  page: number;
  pagina: number;
};

export type FraccionItem = {
  concesionId: number;
  fecha: string;
  importe: number;
  idConvocatoria: number | null;
  codigoBdns: string;
  titulo: string;
};

export type FraccionAlert = {
  id: number;
  regla: string;
  umbral: number;
  umbralCodigo: string;
  motivo: string;
  nif: string;
  beneficiarioId: number | null;
  nombre: string;
  organismo: string;
  ccaa: string;
  fechaInicio: string;
  fechaFin: string;
  anio: number;
  n: number;
  nConvocatorias: number;
  importeSuma: number;
  puntuacion: number;
  medianaOrganismo: number;
  items: FraccionItem[];
};

const first = (params: AlertSearch, key: string) => {
  const value = params[key];
  if (Array.isArray(value)) {
    return value[0] ?? "";
  }
  return value ?? "";
};

export const parseAlertFilters = (params: AlertSearch): AlertFilters => {
  const page = parsePageNumber(first(params, "page"));
  const pagina = parsePageNumber(first(params, "pagina"));
  return {
    ccaa: first(params, "ccaa").trim(),
    organismo: first(params, "organismo").trim(),
    anio: first(params, "anio").trim(),
    tipo: first(params, "tipo").trim(),
    page,
    pagina,
  };
};

export const alertQuery = (filters: AlertFilters, patch: Partial<AlertFilters> = {}) => {
  const next = { ...filters, ...patch };
  const params = new URLSearchParams();
  if (next.ccaa) {
    params.set("ccaa", next.ccaa);
  }
  if (next.organismo) {
    params.set("organismo", next.organismo);
  }
  if (next.anio) {
    params.set("anio", next.anio);
  }
  if (next.tipo) {
    params.set("tipo", next.tipo);
  }
  if (next.page > 1) {
    params.set("page", String(next.page));
  }
  if (next.pagina > 1) {
    params.set("pagina", String(next.pagina));
  }
  const query = params.toString();
  if (!query) {
    return "";
  }
  return `?${query}`;
};

// LIKE NULL matches no rows. A punctuation-only search must not become LIKE '%'.
export const alertAuthorityPrefix = (value: string) => {
  const prefix = fold(value);
  return prefix ? `${prefix}%` : null;
};

const fraccionWhere = (filters: AlertFilters) => {
  const clauses: string[] = [];
  const params: SQLInputValue[] = [];
  if (filters.ccaa) {
    clauses.push("ccaa = ?");
    params.push(filters.ccaa);
  }
  if (filters.anio) {
    clauses.push("anio = ?");
    params.push(Number(filters.anio));
  }
  if (filters.organismo) {
    clauses.push("organismo_norm LIKE ?");
    params.push(alertAuthorityPrefix(filters.organismo));
  }
  if (filters.tipo === "banda" || filters.tipo === "suma") {
    clauses.push("regla = ?");
    params.push(filters.tipo);
  }
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  return { where, params };
};

export type ConcentracionRow = {
  id: number;
  organismo: string;
  ccaa: string;
  anio: number;
  n: number;
  nBeneficiarios: number;
  importe: number;
  hhi: number;
  top1: number;
  top5: number;
  alerta: boolean;
};

export type RecurrenteRow = {
  id: number;
  organismo: string;
  ccaa: string;
  beneficiarioId: number | null;
  nif: string;
  nombre: string;
  nAnios: number;
  anioMin: number;
  anioMax: number;
  n: number;
  importe: number;
  anios: number[];
};

const mapConcentracion = (row: Record<string, SQLOutputValue>): ConcentracionRow => ({
  id: asNumber(row.id),
  organismo: asString(row.organismo),
  ccaa: asString(row.ccaa),
  anio: asNumber(row.anio),
  n: asNumber(row.n),
  nBeneficiarios: asNumber(row.n_beneficiarios),
  importe: asNumber(row.importe),
  hhi: asNumber(row.hhi),
  top1: asNumber(row.top1),
  top5: asNumber(row.top5),
  alerta: asNumber(row.alerta) === 1,
});

export const listConcentracion = async (filters: AlertFilters) => {
  const db = await getDb();
  const year = filters.anio ? Number(filters.anio) : 0;
  const clauses = ["anio = ?"];
  const params: SQLInputValue[] = [year];
  if (filters.ccaa) {
    clauses.push("ccaa = ?");
    params.push(filters.ccaa);
  }
  if (filters.organismo) {
    clauses.push("organismo_norm LIKE ?");
    params.push(alertAuthorityPrefix(filters.organismo));
  }
  const where = `WHERE ${clauses.join(" AND ")}`;
  const total = asNumber(
    (db.prepare(`SELECT COUNT(*) AS n FROM alert_concentracion ${where}`).get(...params) as { n: number }).n,
  );
  const rows = db
    .prepare(
      `SELECT * FROM alert_concentracion ${where} ORDER BY alerta DESC, hhi DESC, importe DESC, id DESC LIMIT ? OFFSET ?`,
    )
    .all(...params, ALERT_PAGE_SIZE, pageOffset(filters.page, total, ALERT_PAGE_SIZE)) as Record<string, SQLOutputValue>[];
  const ccaa = (
    db.prepare("SELECT DISTINCT ccaa FROM alert_concentracion WHERE anio = 0 ORDER BY ccaa").all() as {
      ccaa: string;
    }[]
  ).map((row) => row.ccaa);
  const anios = (
    db.prepare("SELECT DISTINCT anio FROM alert_concentracion WHERE anio != 0 ORDER BY anio").all() as {
      anio: number;
    }[]
  ).map((row) => asNumber(row.anio));
  const organismos = (
    db
      .prepare(
        "SELECT organismo FROM alert_concentracion WHERE anio = 0 GROUP BY organismo ORDER BY SUM(n) DESC LIMIT 300",
      )
      .all() as { organismo: string }[]
  ).map((row) => row.organismo);
  return {
    rows: rows.map(mapConcentracion),
    total,
    ccaa,
    anios,
    organismos,
    pageSize: ALERT_PAGE_SIZE,
    flagged: asNumber(
      (
        db.prepare(`SELECT COUNT(*) AS n FROM alert_concentracion ${where} AND alerta = 1`).get(...params) as {
          n: number;
        }
      ).n,
    ),
  };
};

export const listRecurrentes = async (filters: AlertFilters) => {
  const db = await getDb();
  const clauses: string[] = [];
  const params: SQLInputValue[] = [];
  let from = "FROM alert_recurrente r";
  if (filters.anio) {
    from += " JOIN alert_recurrente_anio y ON y.recurrente_id = r.id AND y.anio = ?";
    params.push(Number(filters.anio));
  }
  clauses.push("r.n_anios >= 4");
  clauses.push("r.importe >= 1000000");
  clauses.push("substr(r.nif, 1, 1) NOT IN ('P', 'Q', 'S')");
  clauses.push("upper(r.nombre) NOT LIKE '%UNIVERSIDAD%'");
  clauses.push("upper(r.nombre) NOT LIKE '%UNIVERSITAT%'");
  if (filters.ccaa) {
    clauses.push("r.ccaa = ?");
    params.push(filters.ccaa);
  }
  if (filters.organismo) {
    clauses.push("r.organismo_norm LIKE ?");
    params.push(alertAuthorityPrefix(filters.organismo));
  }
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  const total = asNumber(
    (db.prepare(`SELECT COUNT(*) AS n ${from} ${where}`).get(...params) as { n: number }).n,
  );
  const rows = db
    .prepare(
      `SELECT r.* ${from} ${where} ORDER BY r.n_anios DESC, r.importe DESC, r.id DESC LIMIT ? OFFSET ?`,
    )
    .all(...params, ALERT_PAGE_SIZE, pageOffset(filters.pagina, total, ALERT_PAGE_SIZE)) as Record<string, SQLOutputValue>[];
  const ids = rows.map((row) => asNumber(row.id));
  const years = new Map<number, number[]>();
  if (ids.length > 0) {
    const marks = ids.map(() => "?").join(",");
    const yearRows = db
      .prepare(
        `SELECT recurrente_id, anio FROM alert_recurrente_anio WHERE recurrente_id IN (${marks}) ORDER BY anio`,
      )
      .all(...ids) as Record<string, SQLOutputValue>[];
    for (const yearRow of yearRows) {
      const id = asNumber(yearRow.recurrente_id);
      const list = years.get(id) ?? [];
      list.push(asNumber(yearRow.anio));
      years.set(id, list);
    }
  }
  const mapped: RecurrenteRow[] = rows.map((row) => ({
    id: asNumber(row.id),
    organismo: asString(row.organismo),
    ccaa: asString(row.ccaa),
    beneficiarioId: asNumberOrNull(row.beneficiario_id),
    nif: asString(row.nif),
    nombre: asString(row.nombre),
    nAnios: asNumber(row.n_anios),
    anioMin: asNumber(row.anio_min),
    anioMax: asNumber(row.anio_max),
    n: asNumber(row.n),
    importe: asNumber(row.importe),
    anios: years.get(asNumber(row.id)) ?? [],
  }));
  return { rows: mapped, total, pageSize: ALERT_PAGE_SIZE };
};

export type CalendarioRow = {
  id: number;
  tipo: string;
  organismo: string;
  ccaa: string;
  anio: number;
  etiqueta: string;
  motivo: string;
  fechaInicio: string;
  fechaFin: string;
  n: number;
  importe: number;
  referencia: number;
};

export const listCalendario = async (filters: AlertFilters) => {
  const db = await getDb();
  const clauses: string[] = [];
  const params: SQLInputValue[] = [];
  if (filters.ccaa) {
    clauses.push("ccaa = ?");
    params.push(filters.ccaa);
  }
  if (filters.anio) {
    clauses.push("anio = ?");
    params.push(Number(filters.anio));
  }
  if (filters.organismo) {
    clauses.push("organismo_norm LIKE ?");
    params.push(alertAuthorityPrefix(filters.organismo));
  }
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  const counts = new Map(
    db.prepare(`SELECT tipo, COUNT(*) AS n FROM alert_calendario ${where} GROUP BY tipo`)
      .all(...params).map((row) => [asString(row.tipo), asNumber(row.n)]),
  );
  const tipo = filters.tipo || (counts.has("elecciones") ? "elecciones" : counts.keys().next().value ?? "elecciones");
  const total = counts.get(tipo) ?? 0;
  const rows = db
    .prepare(
      `SELECT * FROM alert_calendario ${where} ${where ? "AND" : "WHERE"} tipo = ?
       ORDER BY n DESC, importe DESC, id DESC LIMIT ? OFFSET ?`,
    )
    .all(...params, tipo, ALERT_PAGE_SIZE, pageOffset(filters.page, total, ALERT_PAGE_SIZE)) as Record<string, SQLOutputValue>[];
  const mapped: CalendarioRow[] = rows.map((row) => ({
    id: asNumber(row.id),
    tipo: asString(row.tipo),
    organismo: asString(row.organismo),
    ccaa: asString(row.ccaa),
    anio: asNumber(row.anio),
    etiqueta: asString(row.etiqueta),
    motivo: asString(row.motivo),
    fechaInicio: asString(row.fecha_inicio),
    fechaFin: asString(row.fecha_fin),
    n: asNumber(row.n),
    importe: asNumber(row.importe),
    referencia: asNumber(row.referencia),
  }));
  const ccaa = (db.prepare("SELECT DISTINCT ccaa FROM alert_calendario ORDER BY ccaa").all() as { ccaa: string }[]).map(
    (row) => row.ccaa,
  );
  const anios = (db.prepare("SELECT DISTINCT anio FROM alert_calendario WHERE tipo = ? ORDER BY anio DESC").all(tipo) as { anio: number }[]).map(
    (row) => asNumber(row.anio),
  );
  const organismos = (
    db
      .prepare("SELECT organismo FROM alert_calendario GROUP BY organismo ORDER BY COUNT(*) DESC LIMIT 300")
      .all() as { organismo: string }[]
  ).map((row) => row.organismo);
  return { rows: mapped, total, counts, tipo, ccaa, anios, organismos, pageSize: ALERT_PAGE_SIZE };
};

// The first view counts grants. The other two count issuers. Apply the
// same territory and name filters to all three before paginating one view.
const statistics = {
  atipico: { table: "alert_outlier", order: "zeta" },
  redondo: { table: "alert_redondo", order: "cuota" },
  benford: { table: "alert_benford", order: "mad" },
} as const;

export type StatisticKind = keyof typeof statistics;

const statisticalRows = async (filters: AlertFilters, kind: StatisticKind) => {
  const db = await getDb();
  const clauses: string[] = [];
  const params: SQLInputValue[] = [];
  if (filters.ccaa) {
    clauses.push("ccaa = ?");
    params.push(filters.ccaa);
  }
  if (filters.organismo) {
    clauses.push("organismo_norm LIKE ?");
    params.push(alertAuthorityPrefix(filters.organismo));
  }
  const where = (key: StatisticKind) => {
    const conditions = key === "atipico" ? clauses : ["alerta = 1", ...clauses];
    return conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  };
  const count = (key: StatisticKind) => asNumber(db.prepare(
    `SELECT COUNT(*) AS n FROM ${statistics[key].table} ${where(key)}`
  ).get(...params)!.n);
  const counts = { atipico: count("atipico"), redondo: count("redondo"), benford: count("benford") };
  const total = counts[kind];
  const { table, order } = statistics[kind];
  const selected = `SELECT * FROM ${table} ${where(kind)} ORDER BY ${order} DESC, id DESC LIMIT ? OFFSET ?`;
  // Fetch dates only for the visible grants, keeping the original ranking.
  const sql = kind === "atipico" ? `
    WITH selected AS MATERIALIZED (${selected})
    SELECT s.*, c.fecha FROM selected s LEFT JOIN concesion c ON c.id = s.concesion_id
    ORDER BY s.zeta DESC, s.id DESC` : selected;
  const rows = db.prepare(sql).all(...params, ALERT_PAGE_SIZE, pageOffset(filters.page, total, ALERT_PAGE_SIZE));
  const ccaa = db.prepare(`SELECT DISTINCT ccaa FROM ${table} ORDER BY ccaa`).all().map(row => asString(row.ccaa));
  const organismos = db.prepare(`
    SELECT organismo FROM ${table} ${kind === "atipico" ? "" : "WHERE alerta = 1"}
    GROUP BY organismo ORDER BY COUNT(*) DESC, organismo LIMIT 300
  `).all().map(row => asString(row.organismo));
  return { total, counts, pageSize: ALERT_PAGE_SIZE, ccaa, organismos, rows };
};

export const listOutliers = async (filters: AlertFilters) => {
  const { rows, ...page } = await statisticalRows(filters, "atipico");
  return {
    ...page,
    rows: rows.map(row => ({
      id: asNumber(row.id),
      concesionId: asNumber(row.concesion_id),
      fecha: asString(row.fecha),
      organismo: asString(row.organismo),
      ccaa: asString(row.ccaa),
      beneficiarioId: asNumberOrNull(row.beneficiario_id),
      nombre: redactPersonalIdentifiers(asString(row.nombre)),
      nif: redactPersonalIdentifiers(asString(row.nif)),
      tipo: asString(row.tipo),
      importe: asNumber(row.importe),
      mediana: asNumber(row.mediana),
      zeta: asNumber(row.zeta),
      nGrupo: asNumber(row.n_grupo),
    })),
  };
};

const agencyStatistics = async (filters: AlertFilters, kind: "benford" | "redondo") => {
  const { rows, ...page } = await statisticalRows(filters, kind);
  return {
    ...page,
    rows: rows.map(row => ({
      id: asNumber(row.id),
      organismo: asString(row.organismo),
      ccaa: asString(row.ccaa),
      n: asNumber(row.n),
      mad: asNumber(row.mad),
      cuota: asNumber(row.cuota),
      cuotaGlobal: asNumber(row.cuota_global),
    })),
  };
};

export const listBenford = (filters: AlertFilters) => agencyStatistics(filters, "benford");
export const listRedondo = (filters: AlertFilters) => agencyStatistics(filters, "redondo");

export const listDirecta = async (filters: AlertFilters) => {
  const db = await getDb();
  const clauses: string[] = [];
  const params: SQLInputValue[] = [];
  if (filters.ccaa) {
    clauses.push("ccaa = ?");
    params.push(filters.ccaa);
  }
  if (filters.organismo) {
    clauses.push("organismo_norm LIKE ?");
    params.push(alertAuthorityPrefix(filters.organismo));
  }
  // A grant may match both phrases. Rank each term independently so every
  // percentage has a single, unambiguous denominator.
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  const counts = db.prepare(`
    SELECT COUNT(*) FILTER (WHERE n_directa > 0) AS directa,
           COUNT(*) FILTER (WHERE n_nominativa > 0) AS nominativa
    FROM alert_directa ${where}
  `).get(...params)!;
  const tipo = filters.tipo === "nominativa" || (!filters.tipo && !counts.directa && counts.nominativa)
    ? "nominativa" : "directa";
  const metric = tipo === "directa" ? "n_directa" : "n_nominativa";
  const total = asNumber(counts[tipo]);
  const rows = db.prepare(`
    SELECT id, organismo, organismo_norm, ccaa, n, ${metric} AS matches
    FROM alert_directa ${where} ${where ? "AND" : "WHERE"} ${metric} > 0
    ORDER BY ${metric} DESC, n ASC, id DESC LIMIT ? OFFSET ?
  `).all(...params, ALERT_PAGE_SIZE, pageOffset(filters.page, total, ALERT_PAGE_SIZE));

  // Mirror build_directa's title test. Start with the issuer index and verify
  // that the example actually has a grant from the selected issuer.
  const titleMatch = tipo === "nominativa" ? "UPPER(cv.titulo) LIKE '%NOMINATIV%'" : `(
    UPPER(cv.titulo) LIKE '%CONCESION DIRECTA%' OR UPPER(cv.titulo) LIKE '%CONCESIÓN DIRECTA%'
    OR UPPER(cv.titulo) LIKE '%CONCESSIO DIRECTA%' OR UPPER(cv.titulo) LIKE '%CONCESSIÓ DIRECTA%'
  )`;
  const example = db.prepare(`
    SELECT cv.codigo_bdns, cv.titulo
    FROM lut_organismo o CROSS JOIN convocatoria cv ON cv.organismo_id = o.id
    WHERE o.organismo_norm = ? AND cv.codigo_bdns != '' AND ${titleMatch}
      AND EXISTS (
        SELECT 1 FROM concesion c
        WHERE c.id_convocatoria = cv.id AND c.organismo_id = o.id
          AND c.instrumento_id = (SELECT id FROM lut_instrumento WHERE slug = 'subvencion')
      )
    LIMIT 1
  `);
  const ccaa = db.prepare("SELECT DISTINCT ccaa FROM alert_directa ORDER BY ccaa").all().map((row) => asString(row.ccaa));
  const organismos = db.prepare(`
    SELECT organismo FROM alert_directa WHERE ${metric} > 0 ORDER BY ${metric} DESC, id DESC LIMIT 300
  `).all().map((row) => asString(row.organismo));
  return {
    tipo,
    total,
    counts: { directa: asNumber(counts.directa), nominativa: asNumber(counts.nominativa) },
    pageSize: ALERT_PAGE_SIZE,
    ccaa,
    organismos,
    rows: rows.map((row) => {
      const call = example.get(row.organismo_norm);
      return {
        id: asNumber(row.id),
        organismo: asString(row.organismo),
        ccaa: asString(row.ccaa),
        n: asNumber(row.n),
        matches: asNumber(row.matches),
        example: call ? {
          code: asString(call.codigo_bdns),
          title: redactPersonalIdentifiers(asString(call.titulo)),
        } : null,
      };
    }),
  };
};

export const listFraccionamiento = async (filters: AlertFilters) => {
  // Each group includes every grant in the comparison and its supporting records.
  const pageSize = 8;
  const db = await getDb();
  const { where, params } = fraccionWhere(filters);
  // Count both views under the same territory, year and issuer filters.
  const base = fraccionWhere({ ...filters, tipo: "" });
  const countRow = db.prepare(`
    SELECT COUNT(*) AS todos, COUNT(*) FILTER (WHERE regla = 'banda') AS banda,
      COUNT(*) FILTER (WHERE regla = 'suma') AS suma
    FROM alert_fraccion ${base.where}
  `).get(...base.params) as Record<string, SQLOutputValue>;
  const counts = { todos: asNumber(countRow.todos), banda: asNumber(countRow.banda), suma: asNumber(countRow.suma) };
  const total = filters.tipo === "banda" || filters.tipo === "suma" ? counts[filters.tipo] : counts.todos;
  const rows = db
    .prepare(
      `SELECT * FROM alert_fraccion ${where} ORDER BY puntuacion DESC, importe_suma DESC, id DESC LIMIT ? OFFSET ?`,
    )
    .all(...params, pageSize, pageOffset(filters.page, total, pageSize)) as Record<string, SQLOutputValue>[];
  const ids = rows.map((row) => asNumber(row.id));
  const itemsByAlert = new Map<number, FraccionItem[]>();
  if (ids.length > 0) {
    const marks = ids.map(() => "?").join(",");
    const items = db
      .prepare(
        `SELECT alert_id, concesion_id, fecha, importe, id_convocatoria, codigo_bdns, titulo
         FROM alert_fraccion_item WHERE alert_id IN (${marks}) ORDER BY fecha, concesion_id`,
      )
      .all(...ids) as Record<string, SQLOutputValue>[];
    for (const item of items) {
      const alertId = asNumber(item.alert_id);
      const list = itemsByAlert.get(alertId) ?? [];
      list.push({
        concesionId: asNumber(item.concesion_id),
        fecha: asString(item.fecha),
        importe: asNumber(item.importe),
        idConvocatoria: asNumberOrNull(item.id_convocatoria),
        codigoBdns: asString(item.codigo_bdns),
        titulo: asString(item.titulo),
      });
      itemsByAlert.set(alertId, list);
    }
  }
  const alerts: FraccionAlert[] = rows.map((row) => ({
    id: asNumber(row.id),
    regla: asString(row.regla),
    umbral: asNumber(row.umbral),
    umbralCodigo: asString(row.umbral_codigo),
    motivo: grantPatternExplanation(asNumber(row.n), asString(row.regla)),
    nif: asString(row.nif),
    beneficiarioId: asNumberOrNull(row.beneficiario_id),
    nombre: asString(row.nombre),
    organismo: asString(row.organismo),
    ccaa: asString(row.ccaa),
    fechaInicio: asString(row.fecha_inicio),
    fechaFin: asString(row.fecha_fin),
    anio: asNumber(row.anio),
    n: asNumber(row.n),
    nConvocatorias: asNumber(row.n_convocatorias),
    importeSuma: asNumber(row.importe_suma),
    puntuacion: asNumber(row.puntuacion),
    medianaOrganismo: asNumber(row.mediana_organismo),
    items: itemsByAlert.get(asNumber(row.id)) ?? [],
  }));
  const ccaa = (db.prepare("SELECT DISTINCT ccaa FROM alert_fraccion ORDER BY ccaa").all() as { ccaa: string }[]).map(
    (row) => row.ccaa,
  );
  const anios = (db.prepare("SELECT DISTINCT anio FROM alert_fraccion ORDER BY anio").all() as { anio: number }[]).map(
    (row) => asNumber(row.anio),
  );
  const organismos = (
    db
      .prepare(
        "SELECT organismo, COUNT(*) AS n FROM alert_fraccion GROUP BY organismo ORDER BY n DESC LIMIT 300",
      )
      .all() as { organismo: string }[]
  ).map((row) => row.organismo);
  return { alerts, counts, total, ccaa, anios, organismos, pageSize };
};

export type VinculoItem = {
  concesionId: number;
  fecha: string;
  importe: number;
  titulo: string;
  codigoBdns: string;
};

export type VinculoAlert = {
  id: number;
  confianza: number;
  lugares: number;
  modo: string;
  motivo: string;
  nif: string;
  beneficiarioId: number | null;
  empresa: string;
  adminNombre: string;
  adminCargo: string;
  adminDesde: string;
  adminHasta: string;
  politicoNombre: string;
  rol: string;
  cuerpo: string;
  partido: string;
  ccaa: string;
  organismo: string;
  anio: number;
  fechaInicio: string;
  fechaFin: string;
  n: number;
  importeSuma: number;
  fuente: string;
  fuenteUrl: string;
  mandatoDesde: string;
  mandatoHasta: string;
  precisionFechas: string;
  items: VinculoItem[];
};

const vinculoWhere = (filters: AlertFilters) => {
  const clauses: string[] = [];
  const params: SQLInputValue[] = [];
  if (filters.ccaa) {
    clauses.push("ccaa = ?");
    params.push(filters.ccaa);
  }
  if (filters.anio) {
    clauses.push("anio = ?");
    params.push(Number(filters.anio));
  }
  if (filters.organismo) {
    clauses.push("organismo_norm LIKE ?");
    params.push(alertAuthorityPrefix(filters.organismo));
  }
  if (filters.tipo) {
    clauses.push("rol = ?");
    params.push(filters.tipo);
  }
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  return { where, params };
};

const mapVinculo = (row: Record<string, SQLOutputValue>, items: VinculoItem[]): VinculoAlert => ({
  id: asNumber(row.id),
  confianza: asNumber(row.confianza),
  lugares: asNumber(row.lugares),
  modo: asString(row.modo),
  motivo: politicalNameExplanation(asString(row.admin_desde), asString(row.admin_hasta)),
  nif: asString(row.nif),
  beneficiarioId: asNumberOrNull(row.beneficiario_id),
  empresa: asString(row.empresa),
  adminNombre: asString(row.admin_nombre),
  adminCargo: asString(row.admin_cargo),
  adminDesde: asString(row.admin_desde),
  adminHasta: asString(row.admin_hasta),
  politicoNombre: asString(row.politico_nombre),
  rol: asString(row.rol),
  cuerpo: asString(row.cuerpo),
  partido: asString(row.partido),
  ccaa: asString(row.ccaa),
  organismo: asString(row.organismo),
  anio: asNumber(row.anio),
  fechaInicio: asString(row.fecha_inicio),
  fechaFin: asString(row.fecha_fin),
  n: asNumber(row.n),
  importeSuma: asNumber(row.importe_suma),
  fuente: asString(row.fuente),
  fuenteUrl: asString(row.fuente_url),
  mandatoDesde: asString(row.mandato_desde),
  mandatoHasta: asString(row.mandato_hasta),
  precisionFechas: asString(row.precision_fechas),
  items,
});

const vinculoItems = (db: Awaited<ReturnType<typeof getDb>>, ids: number[]) => {
  const itemsByAlert = new Map<number, VinculoItem[]>();
  if (ids.length === 0) {
    return itemsByAlert;
  }
  const marks = ids.map(() => "?").join(",");
  const items = db
    .prepare(
      `SELECT alert_id, concesion_id, fecha, importe, titulo, codigo_bdns
       FROM alert_vinculo_item WHERE alert_id IN (${marks}) ORDER BY fecha, concesion_id`,
    )
    .all(...ids) as Record<string, SQLOutputValue>[];
  for (const item of items) {
    const alertId = asNumber(item.alert_id);
    const list = itemsByAlert.get(alertId) ?? [];
    list.push({
      concesionId: asNumber(item.concesion_id),
      fecha: asString(item.fecha),
      importe: asNumber(item.importe),
      titulo: asString(item.titulo),
      codigoBdns: asString(item.codigo_bdns),
    });
    itemsByAlert.set(alertId, list);
  }
  return itemsByAlert;
};

const isMissingTable = (error: unknown) => {
  const message = error instanceof Error ? error.message : "";
  return message.includes("no such table");
};

export const listVinculos = async (filters: AlertFilters) => {
  const pageSize = 16;
  const db = await getDb();
  const { where, params } = vinculoWhere(filters);
  const total = asNumber((db.prepare(`SELECT COUNT(*) AS n FROM alert_vinculo ${where}`).get(...params) as { n: number }).n);
  const rows = db
    .prepare(
      `SELECT * FROM alert_vinculo ${where} ORDER BY confianza DESC, importe_suma DESC, id DESC LIMIT ? OFFSET ?`,
    )
    .all(...params, pageSize, pageOffset(filters.page, total, pageSize)) as Record<string, SQLOutputValue>[];
  const grouped = vinculoItems(
    db,
    rows.map((row) => asNumber(row.id)),
  );
  const alerts = rows.map((row) => mapVinculo(row, grouped.get(asNumber(row.id)) ?? []));
  const ccaa = (db.prepare("SELECT DISTINCT ccaa FROM alert_vinculo ORDER BY ccaa").all() as { ccaa: string }[]).map(
    (row) => row.ccaa,
  );
  const anios = (db.prepare("SELECT DISTINCT anio FROM alert_vinculo ORDER BY anio").all() as { anio: number }[]).map(
    (row) => asNumber(row.anio),
  );
  const organismos = (
    db
      .prepare("SELECT organismo, COUNT(*) AS n FROM alert_vinculo GROUP BY organismo ORDER BY n DESC LIMIT 300")
      .all() as { organismo: string }[]
  ).map((row) => row.organismo);
  const roles = db.prepare("SELECT DISTINCT rol FROM alert_vinculo").all().map(row => asString(row.rol));
  return { alerts, total, ccaa, anios, organismos, pageSize, roles };
};

export const listVinculosBeneficiario = async (nif: string) => {
  const cleaned = nif.trim();
  if (!cleaned) {
    return [];
  }
  const db = await getDb();
  try {
    const rows = db
      .prepare(
        `SELECT * FROM alert_vinculo WHERE nif = ? ORDER BY confianza DESC, importe_suma DESC, anio DESC LIMIT 20`,
      )
      .all(cleaned) as Record<string, SQLOutputValue>[];
    const grouped = vinculoItems(
      db,
      rows.map((row) => asNumber(row.id)),
    );
    return rows.map((row) => mapVinculo(row, grouped.get(asNumber(row.id)) ?? []));
  } catch (error) {
    if (isMissingTable(error)) {
      return [];
    }
    throw error;
  }
};
