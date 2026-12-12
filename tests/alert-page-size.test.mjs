import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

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
const { parseAlertFilters, listFraccionamiento } = await import("../src/lib/alerts.ts");
const { listContratos } = await import("../src/lib/contratos.ts");
const { listSociedades, listVinculos } = await import("../src/lib/registro.ts");
hooks.deregister();

test("evidence-heavy alert pages stay bounded and cover all matching results in order", async t => {
  const db = await getDb();
  t.after(() => db.close());
  db.exec(`
    CREATE TABLE alert_fraccion (id, regla, organismo, ccaa, anio, puntuacion, importe_suma);
    CREATE TABLE alert_fraccion_item (alert_id, concesion_id, fecha, importe, id_convocatoria, codigo_bdns, titulo);
    CREATE TABLE alert_contrato (id, nivel, organismo, ccaa, anio, puntuacion, menor, sin_concurrencia, dias, importe_contrato);
    CREATE TABLE alert_contrato_item (alert_id, fecha);
    CREATE TABLE alert_contrato_pieza (alert_id, expediente, lote, fecha, importe, titulo, url, organo);
    CREATE TABLE placsp_meta (key, value);
    CREATE TABLE alert_borme_sociedad (id, regla, organismo, ccaa, anio, importe, peso, motivo);
    CREATE TABLE alert_borme_sociedad_item (alert_id, concesion_id, fecha, importe, codigo_bdns, titulo);
    CREATE TABLE alert_borme_vinculo (id, tipo, organismo, ccaa, anio, importe, n_beneficiarios);
    CREATE TABLE alert_borme_vinculo_miembro (alert_id, beneficiario_id, nif, nombre, importe, n, fuente_url);
    CREATE TABLE alert_borme_vinculo_item (alert_id, beneficiario_id, concesion_id, fecha, importe, titulo);
  `);
  for (let i = 1; i <= 24; i++) {
    const ccaa = i === 24 ? "Sur" : "Norte";
    db.prepare("INSERT INTO alert_fraccion VALUES (?, 'banda', 'A', ?, 2020, 1, 5)").run(i, ccaa);
    db.prepare("INSERT INTO alert_contrato VALUES (?, 'mismo_organo', 'A', ?, 2020, 1, 1, 1, 0, 5)").run(i, ccaa);
    db.prepare("INSERT INTO alert_borme_sociedad VALUES (?, 'nueva_capital', 'A', ?, 2020, 5, 1, '')").run(i, ccaa);
    db.prepare("INSERT INTO alert_borme_vinculo VALUES (?, 'socio', 'A', ?, 2020, 5, 2)").run(i, ccaa);
  }
  db.exec(`INSERT INTO alert_borme_vinculo_miembro VALUES (23, 1, 'A', 'Empresa', 105, 14, 'https://example.org/12345678Z')`);
  for (let i = 1; i <= 14; i++) {
    db.prepare("INSERT INTO alert_borme_vinculo_item VALUES (23, 1, ?, '2020-01-01', ?, 'Datos 12345678Z')").run(i, i);
  }
  for (const [load, size] of [[listContratos, 6], [listFraccionamiento, 8], [listSociedades, 8], [listVinculos, 4]]) {
    const request = page => load(parseAlertFilters({ ccaa: "Norte", page: String(page) }));
    const ids = [];
    for (let page = 1; page <= Math.ceil(23 / size); page++) {
      const result = await request(page);
      assert.equal(result.total, 23);
      assert.equal(result.pageSize, size);
      assert.ok(result.alerts.length <= size);
      ids.push(...result.alerts.map(row => row.id));
    }
    assert.deepEqual(ids, Array.from({ length: 23 }, (_, i) => 23 - i));
    assert.equal((await request(999)).alerts.at(-1).id, 1);
  }
  db.exec(`
    ALTER TABLE alert_borme_vinculo ADD COLUMN organismo_norm TEXT DEFAULT 'AVILA';
    UPDATE alert_borme_vinculo SET tipo = 'domicilio' WHERE id < 3;
    UPDATE alert_borme_vinculo SET tipo = 'administrador', anio = 2021 WHERE id = 3;
  `);
  const scope = parseAlertFilters({ ccaa: "Norte", anio: "2020", organismo: "ávil", tipo: "domicilio", page: "999" });
  const addresses = await listVinculos(scope);
  assert.deepEqual(addresses.counts, { todos: 22, administrador: 0, socio: 20, domicilio: 2 });
  assert.deepEqual(addresses.alerts.map(row => row.id), [2, 1]);
  const none = await listVinculos({ ...scope, tipo: "administrador" });
  assert.equal(none.total, 0);
  assert.deepEqual(none.counts, addresses.counts);
  assert.equal((await listVinculos({ ...scope, organismo: "otro" })).counts.todos, 0);
  const { alerts } = await listVinculos(parseAlertFilters({ ccaa: "Norte" }));
  const member = alerts[0].miembros[0];
  assert.equal(member.n, 14);
  assert.deepEqual(member.items.map(row => row.concesionId), Array.from({ length: 12 }, (_, i) => 14 - i));
  assert.doesNotMatch(JSON.stringify(member), /12345678Z/);
});
