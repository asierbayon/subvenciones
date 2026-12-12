import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { registerHooks } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { after, test } from "node:test";

// Run the real read-only query layer outside a Next request.
const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "next/server") {
      return { shortCircuit: true, url: "data:text/javascript,export async function connection() {}" };
    }
    if (specifier.startsWith("@/")) {
      return nextResolve(new URL(`../src/${specifier.slice(2)}.ts`, import.meta.url).href, context);
    }
    return nextResolve(specifier, context);
  },
});
const { getDashboard, searchBeneficiarios, searchConcesiones, searchConvocatorias } = await import("../src/lib/queries.ts");
const { parseFilters, toQuery, rangeError, amountParam } = await import("../src/lib/params.ts");
hooks.deregister();

const dir = mkdtempSync(join(tmpdir(), "explorer-"));
const original = process.env.BDNS_DB;
process.env.BDNS_DB = join(dir, "test.sqlite");
after(() => {
  if (original === undefined) delete process.env.BDNS_DB;
  else process.env.BDNS_DB = original;
  rmSync(dir, { recursive: true, force: true });
});
const db = new DatabaseSync(process.env.BDNS_DB);
db.exec(`
  CREATE TABLE meta (key TEXT, value TEXT);
  INSERT INTO meta VALUES ('source_record_policy','distinct_id_v1'),
    ('n_convocatorias','2'), ('n_concesiones','3'), ('n_beneficiarios','2');
  CREATE TABLE lut_organismo (id INTEGER PRIMARY KEY, organismo TEXT, organismo_norm TEXT);
  INSERT INTO lut_organismo VALUES (1,'Ayuntamiento','AYUNTAMIENTO'), (2,'Ayuntamiento Norte','AYUNTAMIENTO NORTE');
  CREATE TABLE convocatoria (id INTEGER PRIMARY KEY, titulo TEXT, organismo_id INTEGER, fecha TEXT);
  INSERT INTO convocatoria VALUES (1,'A',1,'2020-01-01'), (2,'B',2,'2020-01-02');
  CREATE VIEW convocatorias AS SELECT *, 'Anexo 12345678Z' AS titulo_cooficial,
    'https://example.test/?nif=12345678%5A' AS url_bases FROM convocatoria;
  CREATE VIRTUAL TABLE conv_fts USING fts5(titulo);
  INSERT INTO conv_fts(rowid,titulo) VALUES (1,'AYUDAS'),(2,'AYUDAS');
  CREATE TABLE lut_persona (id INTEGER PRIMARY KEY, nombre TEXT, nif TEXT);
  INSERT INTO lut_persona VALUES (1,'ABC',''), (2,'DEF','G12345678');
  CREATE TABLE beneficiario (id INTEGER PRIMARY KEY, persona_id INTEGER, importe_total REAL);
  INSERT INTO beneficiario VALUES (1,1,10), (2,2,20);
  CREATE VIEW beneficiarios AS SELECT *, 'Sociedad 12345678Z' AS nombre, 'B12345678' AS nif FROM beneficiario;
  CREATE TABLE concesion (id INTEGER PRIMARY KEY, id_convocatoria INTEGER, persona_id INTEGER, fecha TEXT, organismo_id INTEGER);
  INSERT INTO concesion VALUES (1,1,1,'2020-01-01',1), (2,2,2,'2020-01-02',2), (3,NULL,1,'2020-01-03',2);
  CREATE TABLE concesion_alias (concesion_id INTEGER PRIMARY KEY, nombre TEXT);
  INSERT INTO concesion_alias VALUES (1,'XYZ');
  CREATE VIEW concesiones AS SELECT c.*, COALESCE(a.nombre, p.nombre) AS beneficiario_nombre,
    'Detalle 12345678Z' AS titulo, 'https://example.test/12345678Z' AS url_bases
    FROM concesion c JOIN lut_persona p ON p.id = c.persona_id
    LEFT JOIN concesion_alias a ON a.concesion_id = c.id;
  CREATE TABLE stats_anio (ambito TEXT, anio INTEGER, n INTEGER, importe REAL);
  CREATE TABLE stats_ccaa (ambito TEXT, ccaa TEXT, n INTEGER, importe REAL);
  CREATE TABLE stats_organismo (ambito TEXT, organismo TEXT, n INTEGER, importe REAL);
  CREATE TABLE stats_sector (ambito TEXT, sector TEXT, n INTEGER, importe REAL);
  CREATE TABLE stats_tipo (ambito TEXT, tipo TEXT, n INTEGER, importe REAL);
  CREATE TABLE stats_instrumento (slug TEXT, instrumento TEXT, n INTEGER, importe REAL);
  CREATE VIEW stats_top_beneficiario AS SELECT id AS beneficiario_id, nombre, nif, 'Empresa' AS tipo,
    1 AS n, importe_total AS importe, 'todos' AS ambito FROM beneficiarios;
`);
db.close();

test("sorting by title keeps grants without a matching call in the result set", async () => {
  const result = await searchConcesiones(parseFilters({ sort: "titulo" }));
  assert.equal(result.rows.length, result.total);
  assert.deepEqual(result.rows.map(row => row.id), [2, 1, 3]);
});

test("sorting grants uses the displayed name, including historical aliases", async () => {
  const result = await searchConcesiones(parseFilters({ sort: "beneficiario", dir: "asc" }));
  assert.deepEqual(result.rows.map(row => row.beneficiarioNombre), ["ABC", "DEF", "XYZ"]);
});

test("exact authority filter excludes longer names sharing its prefix", async () => {
  const result = await searchConvocatorias(parseFilters({ organismoExacto: "Ayuntamiento" }));
  assert.equal(result.total, 1);
  assert.deepEqual(result.rows.map(row => row.id), [1]);
});

test("unsearchable input cannot silently select the entire archive", async () => {
  for (const search of [searchConvocatorias, searchConcesiones]) {
    assert.equal((await search(parseFilters({ organismo: "%" }))).total, 0);
  }
  for (const q of ["de la", "!", "x"]) {
    const filters = parseFilters({ q });
    for (const search of [searchBeneficiarios, searchConvocatorias, searchConcesiones]) {
      assert.equal((await search(filters)).total, 0);
    }
  }
});

test("out-of-range pages return the last page of each list with the matching page number", async () => {
  const filters = parseFilters({ page: "999" });
  for (const result of [
    await searchBeneficiarios(filters, 1),
    await searchConvocatorias(filters, 1),
    await searchConcesiones(filters, {}, 2),
  ]) {
    assert.equal(result.page, 2);
    assert.deepEqual(result.rows.map(row => row.id), [1]);
  }
});

test("call, grant, profile and dashboard output masks personal IDs and preserves corporate IDs", async () => {
  const filters = parseFilters({});
  const calls = await searchConvocatorias(filters);
  const grants = await searchConcesiones(filters);
  const profiles = await searchBeneficiarios(filters);
  const dashboard = await getDashboard("todos");
  assert.doesNotMatch(JSON.stringify([calls, grants, profiles, dashboard]), /12345678Z|12345678%5A/);
  assert.equal(calls.rows[0].urlBases, "");
  assert.equal(grants.rows[0].urlBases, "");
  assert.match(profiles.rows[0].nombre, /omitido/);
  assert.equal(dashboard.top[0].nif, "B12345678");
});

test("indicator links preserve the full normalized issuer without matching longer names", async () => {
  const filters = parseFilters({ organismoNormalizado: "Ayuntamiénto.", page: "2" });
  for (const search of [searchConcesiones, searchConvocatorias]) {
    const result = await search(filters);
    assert.deepEqual(result.rows.map(row => row.id), [1]);
    assert.ok((await search(parseFilters({ organismo: "Ayuntamiento" }))).total > 1);
  }
  assert.equal(toQuery(filters, { page: 1 }), "?organismoNormalizado=Ayuntami%C3%A9nto.");
  assert.equal(toQuery(filters, { page: 1, organismoNormalizado: "" }), "");
});

test("invalid amounts or dates never silently return unrestricted grant or call lists", async () => {
  for (const query of [
    { desde: "2026-02-29" }, { hasta: "2025-13-01" }, { desde: "2023-12-01", hasta: "2023-01-01" },
    { min: "0x20" }, { max: "1.2.3,4" }, { min: "1 2" }, { min: "200,50", max: "200" },
  ]) {
    const filters = parseFilters(query);
    assert.ok(rangeError(filters));
    assert.equal((await searchConcesiones(filters)).total, 0);
    assert.equal((await searchConvocatorias(filters)).total, 0);
  }
  const valid = parseFilters({ desde: "2020-02-29", hasta: "2020-02-29", min: "-1.000", max: "0" });
  assert.equal(rangeError(valid), null);
  for (const text of ["1.250,50", "1 250,50", "1250,50", "1250.50"]) assert.equal(amountParam(text), 1250.5);
  assert.equal(amountParam("0,01"), 0.01);
  assert.equal(amountParam("-1.000"), -1000);
});

test("statistics links exclude the same NIF prefixes as the detector and retain blank NIFs", async () => {
  const filters = parseFilters({ muestraEstadistica: "1" });
  const page = await searchConcesiones(filters);
  assert.deepEqual(page.rows.map(row => row.id), [3, 1]);
  assert.equal(toQuery(filters, { page: 2 }), "?muestraEstadistica=1&page=2");
  assert.equal(toQuery(filters, { muestraEstadistica: false }), "");
});

test("full text search and authority filters compose when sorting calls by issuer", async () => {
  const result = await searchConvocatorias(parseFilters({ q: "ayuda", organismoNormalizado: "Ayuntamiento", sort: "organismo" }));
  assert.deepEqual(result.rows.map(row => row.id), [1]);
});
