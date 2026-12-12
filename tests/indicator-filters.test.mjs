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
const { parseAlertFilters, listCalendario, listDirecta, listFraccionamiento, listOutliers, listRedondo, listBenford } = await import("../src/lib/alerts.ts");
const { listContratos } = await import("../src/lib/contratos.ts");
const { listSociedades, referenceGrant } = await import("../src/lib/registro.ts");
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

test("calendar counts each comparison separately and preserves year and issuer filters", async () => {
  const db = await getDb();
  db.exec(`
    CREATE TABLE alert_calendario (id, tipo, organismo, organismo_norm, ccaa, anio INTEGER, etiqueta, motivo,
      fecha_inicio, fecha_fin, n, importe, referencia);
    INSERT INTO alert_calendario VALUES
      (1,'elecciones','Ávila','AVILA','CyL',2019,'elecciones','','2019-04-11','2019-05-25',12,400,0),
      (2,'reemplazo','Ávila','AVILA','CyL',2021,'relevo','','2021-01-01','2021-12-31',100,0,0.1),
      (3,'diciembre','Otro','OTRO','CyL',2021,'diciembre','','2021-12-01','2021-12-31',88,400,2.2);
  `);
  const all = await listCalendario(parseAlertFilters({}));
  assert.deepEqual(all.rows.map(row => row.id), [1]);
  assert.equal(all.counts.get("diciembre"), 1);
  const selected = await listCalendario(parseAlertFilters({ anio: "2021", organismo: "ávila" }));
  assert.equal(selected.tipo, "reemplazo");
  assert.equal(selected.counts.size, 1);
  const empty = await listCalendario(parseAlertFilters({ anio: "2021", tipo: "elecciones" }));
  assert.equal(empty.total, 0);
  assert.equal(empty.counts.get("reemplazo"), 1);
});

test("title matches use separate counts and examples backed by a grant from that issuer", async () => {
  const db = await getDb();
  db.exec(`
    CREATE TABLE alert_directa (id, organismo, organismo_norm, ccaa, n, n_directa, n_nominativa);
    INSERT INTO alert_directa VALUES (1,'Ávila','AVILA','CyL',116,77,77),(2,'Otro','OTRO','Sur',21,0,20);
    CREATE TABLE lut_organismo (id, organismo_norm);
    INSERT INTO lut_organismo VALUES (1,'AVILA'),(2,'OTRO');
    CREATE TABLE lut_instrumento (id, slug);
    INSERT INTO lut_instrumento VALUES (1,'subvencion'),(2,'garantia');
    CREATE TABLE convocatoria (id, organismo_id, codigo_bdns, titulo);
    INSERT INTO convocatoria VALUES (1,1,'101','CONCESIÓN DIRECTA'),(2,1,'102','CONCESIÓN DIRECTA'),
      (3,1,'103','CONCESSIÓ DIRECTA NOMINATIVA 12345678Z');
    CREATE TABLE concesion (id_convocatoria,organismo_id,instrumento_id);
    INSERT INTO concesion VALUES (1,1,2),(2,2,1),(3,1,1);
  `);
  const first = await listDirecta(parseAlertFilters({}));
  assert.deepEqual(first.counts, { directa: 1, nominativa: 2 });
  assert.equal(first.rows[0].matches, 77);
  assert.equal(first.rows[0].example.code, "103");
  assert.doesNotMatch(first.rows[0].example.title, /12345678/);
  const other = await listDirecta(parseAlertFilters({ tipo: "nominativa" }));
  assert.deepEqual(other.rows.map(row => row.matches), [77, 20]);
  assert.equal(other.rows[1].example, null);
  const filtered = await listDirecta(parseAlertFilters({ ccaa: "Sur" }));
  assert.equal(filtered.tipo, "nominativa");
  assert.equal(filtered.total, 1);
});

test("individual amounts and sums keep their own rows, totals and filters", async () => {
  const db = await getDb();
  db.exec(`
    CREATE TABLE alert_fraccion (id, regla, organismo, organismo_norm, ccaa, anio INTEGER, puntuacion, importe_suma);
    INSERT INTO alert_fraccion VALUES
      (1, 'suma', 'Ávila', 'AVILA', 'CyL', 2021, 8, 195000),
      (2, 'banda', 'Ávila', 'AVILA', 'CyL', 2021, 9, 390000),
      (3, 'banda', 'Otro', 'OTRO', 'Sur', 2020, 7, 370000);
    CREATE TABLE alert_fraccion_item (alert_id, concesion_id, fecha, importe, id_convocatoria, codigo_bdns, titulo);
  `);
  const load = params => listFraccionamiento(parseAlertFilters(params));
  assert.deepEqual((await load({})).counts, { todos: 3, banda: 2, suma: 1 });
  assert.deepEqual((await load({ tipo: "banda", organismo: "ávila", ccaa: "CyL" })).counts,
    { todos: 2, banda: 1, suma: 1 });
  const noSums = await load({ tipo: "suma", anio: "2020" });
  assert.deepEqual(noSums.counts, { todos: 1, banda: 1, suma: 0 });
  assert.equal(noSums.total, 0);
  assert.equal((await load({})).total, 3);
  assert.deepEqual((await load({ tipo: "banda", organismo: "avila" })).alerts.map(row => row.id), [2]);
  assert.equal((await load({ tipo: "suma" })).alerts[0].importeSuma, 195000);
});

test("statistical views count only flagged rows under shared filters and keep grant dates in rank order", async (t) => {
  const db = await getDb();
  t.after(() => db.exec("DROP TABLE temp.concesion"));
  db.exec(`
    CREATE TEMP TABLE concesion(id INTEGER PRIMARY KEY, fecha TEXT);
    INSERT INTO concesion(id,fecha) VALUES (42,'2023-04-21');
    CREATE TABLE alert_outlier (id, concesion_id, organismo, organismo_norm, ccaa, zeta, nombre);
    INSERT INTO alert_outlier VALUES
      (1, 42, 'Ávila', 'AVILA', 'CyL', 7, 'Sociedad 12345678Z'),
      (2, 43, 'Ávila', 'AVILA', 'CyL', 7, 'Otra'), (3, 44, 'Otro', 'OTRO', 'Sur', 9, 'Sur');
    CREATE TABLE alert_redondo (id, organismo, organismo_norm, ccaa, n, cuota, cuota_global, alerta);
    INSERT INTO alert_redondo VALUES (1,'Ávila','AVILA','CyL',100,0.7,0.2,1),(2,'Otro','OTRO','Sur',100,0.3,0.2,0);
    CREATE TABLE alert_benford (id, organismo, organismo_norm, ccaa, n, mad, alerta);
    INSERT INTO alert_benford VALUES (1,'Ávila','AVILA','CyL',200,0.04,0),(2,'Otro','OTRO','Sur',500,0.05,1);
  `);
  const filters = parseAlertFilters({ ccaa: "CyL", organismo: "ávil", page: "999" });
  const grants = await listOutliers(filters);
  assert.deepEqual(grants.counts, { atipico: 2, redondo: 1, benford: 0 });
  assert.deepEqual(grants.rows.map(row => row.id), [2, 1]);
  assert.equal(grants.rows[1].fecha, "2023-04-21");
  assert.doesNotMatch(grants.rows[1].nombre, /12345678/);
  assert.equal((await listRedondo(filters)).rows[0].cuota, 0.7);
  assert.deepEqual((await listBenford(filters)).counts, grants.counts);
  assert.equal((await listBenford(parseAlertFilters({}))).rows[0].mad, 0.05);
  assert.equal((await listOutliers(parseAlertFilters({ organismo: "%" }))).total, 0);
});

test("society counts follow shared filters and count project exclusions for the active rule", async () => {
  const db = await getDb();
  db.exec(`
    CREATE TABLE alert_borme_sociedad (id, regla, organismo, organismo_norm, ccaa, anio INTEGER, importe, motivo, peso);
    INSERT INTO alert_borme_sociedad VALUES
      (1,'importe_capital','Ávila','AVILA','CyL',2020,90,'',1),
      (2,'importe_capital','Ávila','AVILA','CyL',2020,120,'',0.25),
      (3,'nueva_capital','Ávila','AVILA','CyL',2020,70,'',1),
      (4,'nueva_capital','Ávila','AVILA','CyL',2020,80,'La convocatoria es de IDAE o de incentivos regionales:',1),
      (5,'disuelta_pronto','Otro','OTRO','Sur',2021,100,'',1);
    CREATE TABLE alert_borme_sociedad_item (alert_id, concesion_id, fecha, importe, codigo_bdns, titulo);
  `);
  const filters = parseAlertFilters({ organismo: "ávil", ccaa: "CyL", anio: "2020", tipo: "importe_capital", page: "999" });
  const result = await listSociedades(filters);
  assert.deepEqual(result.counts, { todos: 2, importe_capital: 1, nueva_capital: 1 });
  assert.equal(result.vehicles, 1);
  assert.equal(result.total, 1);
  const all = await listSociedades(filters, true);
  assert.equal(all.counts.todos, 4);
  assert.deepEqual(all.alerts.map(row => row.id), [2, 1]);
  assert.equal((await listSociedades(parseAlertFilters({}))).vehicles, 2);
  assert.equal((await listSociedades({ ...filters, tipo: "disuelta_pronto" })).total, 0);
  db.exec("ALTER TABLE alert_borme_sociedad DROP COLUMN peso");
  assert.equal((await listSociedades(filters)).total, 2);
});

test("each society rule links the grant matching its interval and amount, never a group total", () => {
  const items = [
    { fecha: "2020-01-03", importe: 20000 }, { fecha: "2020-01-03", importe: 50000 },
    { fecha: "2020-01-04", importe: 20000 },
  ];
  const row = { items, fechaConstitucion: "2020-01-01", fechaDisolucion: "2020-01-06", dias: 2 };
  assert.equal(referenceGrant({ ...row, regla: "nueva_capital" }), items[1]);
  assert.equal(referenceGrant({ ...row, regla: "nueva_disuelta" }), items[1]);
  assert.equal(referenceGrant({ ...row, regla: "disuelta_pronto" }), items[2]);
  assert.equal(referenceGrant({ ...row, regla: "importe_capital", capital: 1000, ratio: 20 }), items[0]);
  assert.equal(referenceGrant({ ...row, regla: "importe_capital", capital: 1000, ratio: 90 }), undefined);
});

test("punctuation-only searches match no issuers and linked contract evidence is redacted", async (t) => {
  const db = await getDb();
  t.after(() => db.close());
  db.exec(`
    CREATE TABLE alert_contrato (id, nivel, organismo, organismo_norm, ccaa, anio, puntuacion,
      menor, sin_concurrencia, dias, importe_contrato, nombre);
    INSERT INTO alert_contrato VALUES (1,'menor_umbral','Ávila','AVILA','Castilla y León',2020,1,1,1,0,20,'Nombre');
    INSERT INTO alert_contrato VALUES (2,'mismo_organo','Otro','OTRO','Sur',2020,1,1,1,0,25,'Nombre');
    CREATE TABLE alert_contrato_item (alert_id, fecha);
    CREATE TABLE alert_contrato_pieza (alert_id, expediente, lote, fecha, importe, titulo, url, organo);
    INSERT INTO alert_contrato_pieza VALUES (1,'Exp. 12345678Z','','2020-02-01',20,
      'Datos 12345678Z','https://example.test/?id=12345678%5A','Organismo');
    CREATE TABLE placsp_meta (key, value);
  `);
  const paired = await listContratos(parseAlertFilters({ tipo: "con_ayuda" }));
  assert.deepEqual(paired.alerts.map(row => row.id), [2]);
  assert.deepEqual(paired.counts, { todos: 2, menor_umbral: 1, con_ayuda: 1 });
  const subtype = await listContratos(parseAlertFilters({ tipo: "mismo_organo", ccaa: "Castilla y León" }));
  assert.equal(subtype.total, 0);
  assert.deepEqual(subtype.counts, { todos: 1, menor_umbral: 1, con_ayuda: 0 });
  const empty = await listContratos(parseAlertFilters({ tipo: "menor_umbral", anio: "2021" }));
  assert.deepEqual(empty.counts, { todos: 0, menor_umbral: 0, con_ayuda: 0 });
  const result = await listContratos(parseAlertFilters({ organismo: "avila" }));
  assert.deepEqual(result.counts, subtype.counts);
  assert.equal(result.total, 1);
  const last = await listContratos(parseAlertFilters({ organismo: "avila", page: "999" }));
  assert.deepEqual(last.alerts, result.alerts);
  const [piece] = result.alerts[0].piezas;
  assert.doesNotMatch(piece.expediente, /12345678/);
  assert.doesNotMatch(piece.titulo, /12345678/);
  assert.equal(piece.url, "");
  assert.equal((await listContratos(parseAlertFilters({ organismo: "%" }))).total, 0);
});
