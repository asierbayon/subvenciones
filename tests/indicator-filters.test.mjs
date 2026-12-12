import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { indicatorGrantHref } from "../src/lib/indicators.ts";

const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "@/lib/db") return {
      shortCircuit: true,
      url: "data:text/javascript," + encodeURIComponent(`
        import { DatabaseSync } from "node:sqlite";
        const db = new DatabaseSync(":memory:");
        export const getDb = async () => db;
        export const asString = v => String(v ?? "");
        export const asNumber = v => Number(v ?? 0);
        export const asNumberOrNull = v => v == null ? null : Number(v);
      `),
    };
    if (specifier.startsWith("@/")) {
      return nextResolve(new URL(`../src/${specifier.slice(2)}.ts`, import.meta.url).href, context);
    }
    return nextResolve(specifier, context);
  },
});
const { getDb } = await import("@/lib/db");
const { parseAlertFilters } = await import("../src/lib/alerts.ts");
const { listContratos } = await import("../src/lib/contratos.ts");
hooks.deregister();

test("indicator links retain the normalized agency, grant instrument and time window", () => {
  const row = { organismo: "Cabildo de Ávila & Norte", anio: 2020 };
  const query = (data, minimum) => new URL(indicatorGrantHref(data, minimum), "https://example.test").searchParams;
  assert.deepEqual(Object.fromEntries(query(row, "0,01")), {
    organismoNormalizado: row.organismo, instrumento: "subvencion", min: "0,01",
    desde: "2020-01-01", hasta: "2020-12-31",
  });
  const calendar = query({ ...row, fechaInicio: "2019-12-08", fechaFin: "2020-01-21" });
  assert.equal(calendar.get("desde"), "2019-12-08");
  assert.equal(calendar.get("hasta"), "2020-01-21");
  assert.equal(query({ ...row, anio: 0 }).has("desde"), false);
});

test("punctuation-only searches match no issuers and linked contract evidence is redacted", async (t) => {
  const db = await getDb();
  t.after(() => db.close());
  db.exec(`
    CREATE TABLE alert_contrato (id, nivel, organismo, organismo_norm, ccaa, anio, puntuacion,
      menor, sin_concurrencia, dias, importe_contrato, nombre);
    INSERT INTO alert_contrato VALUES (1,'menor_umbral','Ávila','AVILA','Castilla y León',2020,1,1,1,0,20,'Nombre');
    CREATE TABLE alert_contrato_item (alert_id, fecha);
    CREATE TABLE alert_contrato_pieza (alert_id, expediente, lote, fecha, importe, titulo, url, organo);
    INSERT INTO alert_contrato_pieza VALUES (1,'Exp. 12345678Z','','2020-02-01',20,
      'Datos 12345678Z','https://example.test/?id=12345678%5A','Organismo');
    CREATE TABLE placsp_meta (key, value);
  `);
  const result = await listContratos(parseAlertFilters({ organismo: "avila" }));
  assert.equal(result.total, 1);
  const last = await listContratos(parseAlertFilters({ organismo: "avila", page: "999" }));
  assert.deepEqual(last.alerts, result.alerts);
  const [piece] = result.alerts[0].piezas;
  assert.doesNotMatch(piece.expediente, /12345678/);
  assert.doesNotMatch(piece.titulo, /12345678/);
  assert.equal(piece.url, "");
  assert.equal((await listContratos(parseAlertFilters({ organismo: "%" }))).total, 0);
});
