import { pageOffset } from "@/lib/page-number";
import type { SQLInputValue, SQLOutputValue } from "node:sqlite";
import { alertAuthorityPrefix, type AlertFilters } from "@/lib/alerts";
import { asNumber, asNumberOrNull, asString, getDb } from "@/lib/db";
import { fold } from "@/lib/utils";
import { publicSourceRow } from "@/lib/redact-identifiers";
import { beneficiaryContracts } from "@/lib/beneficiary-contracts";
import { contractEvidenceIds } from "@/lib/contract-evidence";

export type ContratoItem = {
  concesionId: number;
  fecha: string;
  importe: number;
  codigoBdns: string;
  titulo: string;
  instrumento: string;
};

export type ContratoPieza = {
  expediente: string;
  lote: string;
  fecha: string;
  importe: number | null;
  titulo: string;
  url: string;
  organo: string;
};

export type ContratoAlert = {
  id: number;
  nivel: string;
  via: string;
  motivo: string;
  nif: string;
  beneficiarioId: number | null;
  nombre: string;
  organismo: string;
  ccaa: string;
  anio: number;
  dias: number;
  menor: boolean;
  sinConcurrencia: boolean;
  emergencia: boolean;
  procedimientoNombre: string;
  expediente: string;
  lote: string;
  fechaContrato: string;
  importeContrato: number | null;
  organoContrato: string;
  dir3: string;
  tituloContrato: string;
  url: string;
  fuente: string;
  nConcesiones: number;
  importeConcesiones: number;
  fechaConcesionMin: string;
  fechaConcesionMax: string;
  puntuacion: number;
  nContratos: number;
  umbral: number | null;
  umbralCodigo: string;
  items: ContratoItem[];
  piezas: ContratoPieza[];
};

export type ContratoRow = {
  contractId: number;
  expediente: string;
  lote: string;
  fecha: string;
  importe: number | null;
  organo: string;
  titulo: string;
  url: string;
  procedimientoNombre: string;
  menor: boolean;
  sinConcurrencia: boolean;
  emergencia: boolean;
  fuente: string;
  adjudicatario: string;
  alerta: ContratoAlert | null;
};

const missingTable = (error: unknown) => {
  const message = error instanceof Error ? error.message : "";
  return message.includes("no such table");
};

const mapItem = (row: Record<string, SQLOutputValue>): ContratoItem => publicSourceRow({
  concesionId: asNumber(row.concesion_id),
  fecha: asString(row.fecha),
  importe: asNumber(row.importe),
  codigoBdns: asString(row.codigo_bdns),
  titulo: asString(row.titulo),
  instrumento: asString(row.instrumento),
});

const mapAlert = (row: Record<string, SQLOutputValue>): ContratoAlert => publicSourceRow({
  id: asNumber(row.id),
  nivel: asString(row.nivel),
  via: asString(row.via),
  motivo: "Cruce descriptivo por NIF, fecha y nombre de organismo o jerarquía. El nombre puede corresponder a más de una administración. La procedencia del importe y el tipo de fecha deben comprobarse en el anuncio original.",
  nif: asString(row.nif),
  beneficiarioId: asNumberOrNull(row.beneficiario_id),
  nombre: asString(row.nombre),
  organismo: asString(row.organismo),
  ccaa: asString(row.ccaa),
  anio: asNumber(row.anio),
  dias: asNumber(row.dias),
  menor: asNumber(row.menor) === 1,
  sinConcurrencia: asNumber(row.sin_concurrencia) === 1,
  emergencia: asNumber(row.emergencia) === 1,
  procedimientoNombre: asString(row.procedimiento_nombre),
  expediente: asString(row.expediente),
  lote: asString(row.lote),
  fechaContrato: asString(row.fecha_contrato),
  importeContrato: asNumberOrNull(row.importe_contrato),
  organoContrato: asString(row.organo_contrato),
  dir3: asString(row.dir3),
  tituloContrato: asString(row.titulo_contrato),
  url: asString(row.url),
  fuente: asString(row.fuente),
  nConcesiones: asNumber(row.n_concesiones),
  importeConcesiones: asNumber(row.importe_concesiones),
  fechaConcesionMin: asString(row.fecha_concesion_min),
  fechaConcesionMax: asString(row.fecha_concesion_max),
  puntuacion: asNumber(row.puntuacion ?? 0),
  nContratos: asNumber(row.n_contratos ?? 0),
  umbral: asNumberOrNull(row.umbral ?? null),
  umbralCodigo: asString(row.umbral_codigo),
  items: [],
  piezas: [],
});

const alertOrder = `ORDER BY CASE nivel
           WHEN 'menor_umbral' THEN 0
           WHEN 'mismo_organo' THEN 1
           WHEN 'organo_superior' THEN 2
           ELSE 3 END,
         CASE WHEN nivel = 'menor_umbral' THEN puntuacion ELSE 0 END DESC,
         menor DESC, sin_concurrencia DESC, dias ASC, importe_contrato DESC, id DESC`;

const alertOrderLegacy = `ORDER BY CASE nivel
           WHEN 'mismo_organo' THEN 0
           WHEN 'organo_superior' THEN 1
           ELSE 2 END,
         menor DESC, sin_concurrencia DESC, dias ASC, importe_contrato DESC, id DESC`;

const isMissingColumn = (error: unknown) => {
  const message = error instanceof Error ? error.message : "";
  return message.includes("no such column");
};

const attachPiezas = (db: Awaited<ReturnType<typeof getDb>>, alerts: ContratoAlert[]) => {
  const ids = alerts.filter((alert) => alert.nivel === "menor_umbral").map((alert) => alert.id);
  if (ids.length === 0) {
    return;
  }
  const marks = ids.map(() => "?").join(", ");
  try {
    const rows = db
      .prepare(
        `SELECT alert_id, expediente, lote, fecha, importe, titulo, url, organo
         FROM alert_contrato_pieza WHERE alert_id IN (${marks}) ORDER BY fecha`,
      )
      .all(...ids) as Record<string, SQLOutputValue>[];
    const grouped = new Map<number, ContratoPieza[]>();
    for (const source of rows) {
      const row = publicSourceRow(source);
      const alertId = asNumber(row.alert_id);
      const list = grouped.get(alertId) ?? [];
      list.push({
        expediente: asString(row.expediente),
        lote: asString(row.lote),
        fecha: asString(row.fecha),
        importe: asNumberOrNull(row.importe),
        titulo: asString(row.titulo),
        url: asString(row.url),
        organo: asString(row.organo),
      });
      grouped.set(alertId, list);
    }
    for (const alert of alerts) {
      alert.piezas = grouped.get(alert.id) ?? [];
    }
  } catch (error) {
    if (missingTable(error)) {
      return;
    }
    throw error;
  }
};

const whereOf = (filters: AlertFilters) => {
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
  if (filters.tipo === "con_ayuda") {
    clauses.push("nivel != 'menor_umbral'");
  }
  if (filters.tipo === "menor") {
    clauses.push("menor = 1");
  }
  if (filters.tipo === "sin_concurrencia") {
    clauses.push("sin_concurrencia = 1");
  }
  if (
    filters.tipo === "mismo_organo" ||
    filters.tipo === "organo_superior" ||
    filters.tipo === "misma_administracion" ||
    filters.tipo === "menor_umbral"
  ) {
    clauses.push("nivel = ?");
    params.push(filters.tipo);
  }
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  return { where, params };
};

export const listContratos = async (filters: AlertFilters) => {
  // A series can include twelve contracts with their individual source links.
  const pageSize = 6;
  const db = await getDb();
  try {
    // Each tab replaces tipo but keeps the territory, year and authority.
    const scope = whereOf({ ...filters, tipo: "" });
    const row = db.prepare(
      `SELECT COUNT(*) AS todos,
              COUNT(*) FILTER (WHERE nivel = 'menor_umbral') AS menor_umbral,
              COUNT(*) FILTER (WHERE nivel != 'menor_umbral') AS con_ayuda
       FROM alert_contrato ${scope.where}`,
    ).get(...scope.params) as { todos: number; menor_umbral: number; con_ayuda: number };
    const { where, params } = whereOf(filters);
    const tipo = filters.tipo || "todos";
    const total = tipo === "todos" || tipo === "menor_umbral" || tipo === "con_ayuda"
      ? row[tipo]
      : asNumber(db.prepare(`SELECT COUNT(*) AS n FROM alert_contrato ${where}`).get(...params)?.n ?? 0);
    let rows: Record<string, SQLOutputValue>[];
    try {
      rows = db
        .prepare(`SELECT * FROM alert_contrato ${where} ${alertOrder} LIMIT ? OFFSET ?`)
        .all(...params, pageSize, pageOffset(filters.page, total, pageSize)) as Record<string, SQLOutputValue>[];
    } catch (error) {
      if (!isMissingColumn(error)) {
        throw error;
      }
      rows = db
        .prepare(`SELECT * FROM alert_contrato ${where} ${alertOrderLegacy} LIMIT ? OFFSET ?`)
        .all(...params, pageSize, pageOffset(filters.page, total, pageSize)) as Record<string, SQLOutputValue>[];
    }
    const alerts = rows.map(mapAlert);
    const ids = alerts.map((alert) => alert.id);
    if (ids.length > 0) {
      const marks = ids.map(() => "?").join(", ");
      const itemRows = db
        .prepare(`SELECT * FROM alert_contrato_item WHERE alert_id IN (${marks}) ORDER BY fecha`)
        .all(...ids) as Record<string, SQLOutputValue>[];
      const grouped = new Map<number, ContratoItem[]>();
      for (const item of itemRows) {
        const alertId = asNumber(item.alert_id);
        const list = grouped.get(alertId) ?? [];
        if (list.length < 8) list.push(mapItem(item));
        grouped.set(alertId, list);
      }
      for (const alert of alerts) {
        alert.items = grouped.get(alert.id) ?? [];
      }
    }
    attachPiezas(db, alerts);
    const ccaa = (
      db.prepare("SELECT DISTINCT ccaa FROM alert_contrato ORDER BY ccaa").all() as { ccaa: string }[]
    ).map((row) => row.ccaa);
    const anios = (
      db.prepare("SELECT DISTINCT anio FROM alert_contrato ORDER BY anio").all() as { anio: number }[]
    ).map((row) => asNumber(row.anio));
    const organismos = (
      db
        .prepare("SELECT organismo FROM alert_contrato GROUP BY organismo ORDER BY COUNT(*) DESC LIMIT 300")
        .all() as { organismo: string }[]
    ).map((row) => row.organismo);
    const metaRows = db.prepare("SELECT key, value FROM placsp_meta").all() as { key: string; value: string }[];
    const meta: Record<string, string> = {};
    for (const row of metaRows) {
      meta[row.key] = row.value;
    }
    return { alerts, total, counts: { ...row }, ccaa, anios, organismos, meta, pageSize };
  } catch (error) {
    if (missingTable(error)) {
      return null;
    }
    throw error;
  }
};

export const contratosDeNif = async (nif: string) => {
  if (!nif) {
    return null;
  }
  const db = await getDb();
  try {
    const contractRows = db.prepare(beneficiaryContracts).all(nif);
    const ids = contractRows.flatMap((row) => row.alert_id === null ? [] : [asNumber(row.alert_id)]);
    const alertRows = ids.length
      ? db.prepare(`SELECT * FROM alert_contrato WHERE id IN (${ids.map(() => "?").join(",")})`).all(...ids)
      : [];
    const byId = new Map(loadAlertRows(db, alertRows).map((alert) => [alert.id, alert]));
    const rows: ContratoRow[] = contractRows.map((source) => {
      const row = publicSourceRow(source);
      return {
        contractId: asNumber(row.contract_id),
        expediente: asString(row.expediente),
        lote: asString(row.lote),
        fecha: asString(row.fecha),
        importe: asNumberOrNull(row.importe),
        organo: asString(row.organo),
        titulo: asString(row.titulo),
        url: asString(row.url),
        procedimientoNombre: asString(row.procedimiento_nombre),
        menor: asNumber(row.menor) === 1,
        sinConcurrencia: asNumber(row.sin_concurrencia) === 1,
        emergencia: asNumber(row.emergencia) === 1,
        fuente: asString(row.fuente),
        adjudicatario: asString(row.adjudicatario),
        alerta: row.alert_id === null ? null : byId.get(asNumber(row.alert_id)) ?? null,
      };
    });
    return {
      total: asNumber(contractRows[0]?.total ?? 0),
      alertas: asNumber(contractRows[0]?.linked ?? 0),
      rows,
    };
  } catch (error) {
    if (missingTable(error)) {
      return null;
    }
    throw error;
  }
};

const loadAlertRows = (db: Awaited<ReturnType<typeof getDb>>, rows: Record<string, SQLOutputValue>[]) => {
  const alerts = rows.map(mapAlert);
  const ids = alerts.map((alert) => alert.id);
  if (ids.length === 0) {
    return alerts;
  }
  const marks = ids.map(() => "?").join(", ");
  const itemRows = db
    .prepare(`SELECT * FROM alert_contrato_item WHERE alert_id IN (${marks}) ORDER BY fecha`)
    .all(...ids) as Record<string, SQLOutputValue>[];
  const grouped = new Map<number, ContratoItem[]>();
  for (const item of itemRows) {
    const alertId = asNumber(item.alert_id);
    const list = grouped.get(alertId) ?? [];
    if (list.length < 8) list.push(mapItem(item));
    grouped.set(alertId, list);
  }
  for (const alert of alerts) {
    alert.items = grouped.get(alert.id) ?? [];
  }
  attachPiezas(db, alerts);
  return alerts;
};

const selectAlerts = (
  db: Awaited<ReturnType<typeof getDb>>,
  where: string,
  params: SQLInputValue[],
  limit: number,
) => {
  const sql = (order: string) => `SELECT * FROM alert_contrato ${where} ${order} LIMIT ?`;
  try {
    return db.prepare(sql(alertOrder)).all(...params, limit) as Record<string, SQLOutputValue>[];
  } catch (error) {
    if (!isMissingColumn(error)) {
      throw error;
    }
    return db.prepare(sql(alertOrderLegacy)).all(...params, limit) as Record<string, SQLOutputValue>[];
  }
};

const alertasDeEvidencia = async (target: "grant" | "convocatoria", id: number) => {
  const db = await getDb();
  const ids = contractEvidenceIds(target);
  const where = `WHERE id IN (${ids})`;
  try {
    const total = asNumber((db.prepare(`SELECT COUNT(*) AS n FROM alert_contrato ${where}`).get(id) as { n: number }).n);
    const alerts = loadAlertRows(db, selectAlerts(db, where, [id], 8));
    // Include matching records even when they were outside the pipeline's eight-item sample.
    for (const alert of alerts) {
      const targetColumn = target === "grant" ? "c.id" : "c.id_convocatoria";
      const matching = db.prepare(`SELECT c.id AS concesion_id, c.fecha, c.importe, c.codigo_bdns, c.titulo, c.instrumento
        FROM concesiones c WHERE ${targetColumn} = ? AND c.nif = ? AND c.organismo_norm = ?
          AND c.instrumento_slug = 'subvencion'
          AND c.fecha BETWEEN date(?, '-180 days') AND date(?, '+180 days')`)
        .all(id, alert.nif, fold(alert.organismo), alert.fechaContrato, alert.fechaContrato) as Record<string, SQLOutputValue>[];
      const seen = new Set(alert.items.map((item) => item.concesionId));
      alert.items.push(...matching.map(mapItem).filter((item) => !seen.has(item.concesionId)).slice(0, 12));
    }
    return { total, alerts };
  } catch (error) {
    if (missingTable(error)) return null;
    throw error;
  }
};

export const alertasDeConvocatoria = (id: number) => alertasDeEvidencia("convocatoria", id);
export const alertasDeConcesion = (id: number) => alertasDeEvidencia("grant", id);

export const alertasDeOrganismo = async (organismo: string, exact: boolean) => {
  const folded = fold(organismo);
  if (!folded) {
    return null;
  }
  const db = await getDb();
  try {
    const clause = exact ? "organismo_norm = ?" : "organismo_norm LIKE ?";
    const param = exact ? folded : `${folded}%`;
    const total = asNumber(
      (db.prepare(`SELECT COUNT(*) AS n FROM alert_contrato WHERE ${clause}`).get(param) as { n: number }).n,
    );
    const rows = db
      .prepare(
        `SELECT * FROM alert_contrato WHERE ${clause}
         ORDER BY CASE nivel WHEN 'menor_umbral' THEN 0 WHEN 'mismo_organo' THEN 1 WHEN 'organo_superior' THEN 2 ELSE 3 END,
                  menor DESC, dias ASC
         LIMIT 8`,
      )
      .all(param) as Record<string, SQLOutputValue>[];
    const alerts = loadAlertRows(db, rows);
    return { total, alerts, organismo };
  } catch (error) {
    if (missingTable(error)) {
      return null;
    }
    throw error;
  }
};
