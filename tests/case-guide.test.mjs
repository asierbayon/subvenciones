import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";

const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "@/lib/format") return nextResolve(new URL("../src/lib/format.ts", import.meta.url).href, context);
    return nextResolve(specifier, context);
  },
});
const { caseGuides } = await import("../src/lib/case-guide.ts");
hooks.deregister();

const ref = (detector, detectorId = 1) => ({ detector, detectorId });

test("repeated references keep the original multi-year comparison and a separate grant benchmark", () => {
  const db = new DatabaseSync(":memory:");
  db.exec(`
    CREATE TABLE alert_recurrente(id INTEGER PRIMARY KEY, n_anios, anio_min, anio_max, importe);
    INSERT INTO alert_recurrente VALUES (1,4,2017,2022,2300000);
    CREATE TABLE alert_outlier(id INTEGER PRIMARY KEY, importe, mediana);
    INSERT INTO alert_outlier VALUES (1,33000,3000),(2,58000,2500);
  `);
  const guides = caseGuides(db, [ref("alert_recurrente"), ref("alert_recurrente"), ref("alert_outlier", 2)]);
  assert.equal(guides.length, 2);
  assert.match(guides[0].why, /2017 y 2022.*4 años.*2\.300\.000/);
  assert.match(guides[1].why, /58\.000.*2\.500/);
  db.close();
});

test("shared addresses and names have different checks without disclosing names or addresses", () => {
  const db = new DatabaseSync(":memory:");
  db.exec(`
    CREATE TABLE alert_borme_vinculo(id INTEGER PRIMARY KEY, tipo, n_beneficiarios, etiqueta);
    INSERT INTO alert_borme_vinculo VALUES (1,'domicilio',3,'privado'),(2,'administrador',4,'privado');
  `);
  const [address] = caseGuides(db, [ref("alert_borme_vinculo")]);
  const [name] = caseGuides(db, [ref("alert_borme_vinculo", 2)]);
  assert.match(address.why, /domicilio social en 3 empresas/);
  assert.match(address.check, /gestoría/);
  assert.match(name.why, /administrador en 4 empresas/);
  assert.match(name.check, /llamarse igual/);
  assert.doesNotMatch(JSON.stringify([address, name]), /privado/);
  db.close();
});

test("missing tables and unmatched references do not invent numbers", () => {
  const db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE alert_fraccion(id INTEGER PRIMARY KEY, regla, umbral)");
  const guides = caseGuides(db, [ref("alert_fraccion"), ref("alert_outlier"), ref("unknown")]);
  assert.equal(guides.length, 2);
  for (const guide of guides) assert.doesNotMatch(guide.why, /NaN|undefined|€|[0-9]/);
  db.close();
});
