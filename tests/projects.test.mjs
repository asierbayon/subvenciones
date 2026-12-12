import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { DatabaseSync } from "node:sqlite";
import { after, test } from "node:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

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
const { featuredProjects, projectEvidence, searchProjects } = await import("../src/lib/projects.ts");
hooks.deregister();

const dir = mkdtempSync(join(tmpdir(), "projects-"));
const original = process.env.BDNS_DB;
process.env.BDNS_DB = join(dir, "test.sqlite");
const db = new DatabaseSync(process.env.BDNS_DB);
after(() => {
  db.close();
  if (original === undefined) delete process.env.BDNS_DB;
  else process.env.BDNS_DB = original;
  rmSync(dir, { recursive: true, force: true });
});
db.exec(`
  CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT);
  INSERT INTO meta VALUES ('built_at', 'v1'), ('project_index_v1', 'v1');
  CREATE TABLE convocatoria (id INTEGER PRIMARY KEY, codigo_bdns, titulo);
  INSERT INTO convocatoria VALUES (1,'123','Agua y clima'), (2,'456','Otros proyectos'), (3,'789','Pendiente');
  CREATE VIEW convocatorias AS SELECT *, '' titulo_cooficial, 'Agencia' organismo, '' organo FROM convocatoria;
  CREATE TABLE project_call (call_id INTEGER PRIMARY KEY, basis, countries, topics, terms, search,
    grants, recipients, cents, latest, official);
  INSERT INTO project_call VALUES
    (1,'oficial','["Perú","Bolivia"]','["Agua","Clima"]','[]','agua y clima entidad',2,1,310,'2025-05-01',1),
    (2,'titulo','["Perú"]','["Agua","Clima"]','[]','otros proyectos',2,2,400,'2025-06-01',0),
    (3,'actividad','[]','[]','[]','pendiente',0,0,NULL,NULL,0);
  CREATE TABLE concesiones (id INTEGER PRIMARY KEY, id_convocatoria, beneficiario_nombre, beneficiario_id,
    fecha, importe, instrumento_slug);
  INSERT INTO concesiones VALUES
    (10,1,'Entidad',1,'2025-04-01',1.10,'subvencion'), (11,1,'Entidad',1,'2025-05-01',2,'subvencion'),
    (12,1,'Entidad',1,'2025-01-01',100,'garantia');
`);

test("the homepage shows multi-grant calls to a single entity with their countries", async () => {
  assert.deepEqual(await featuredProjects(), [{
    code: "123", title: "Agua y clima", grants: 2, countries: ["Perú", "Bolivia"], amount: 3.1,
  }]);
});

test("shared filters count each call once and keep all its monetary grants", async () => {
  const result = await searchProjects({ q: "entidad", pais: "Perú", tema: "Agua", min: "3,10", ayudas: "varias" });
  assert.equal(result.total, 1);
  assert.equal(result.cents, 310);
  assert.equal(result.grants, 2);
  assert.deepEqual(result.rows[0].details.map(row => row.id), [11, 10]);
  assert.equal((await searchProjects({ min: "3,11", ayudas: "varias" })).total, 0);
  const all = await searchProjects({ orden: "importe", page: "999" });
  assert.equal(all.current, 1);
  assert.equal(all.pending, 1);
  assert.deepEqual(all.rows.map(row => row.code), ["456", "123", "789"]);
});

test("a stale index is hidden from projects, homepage and related links", async () => {
  db.exec("UPDATE meta SET value='v2' WHERE key='built_at'");
  try {
    assert.equal(await searchProjects({}), null);
    assert.deepEqual(await featuredProjects(), []);
    assert.equal(await projectEvidence(1), null);
  } finally {
    db.exec("UPDATE meta SET value='v1' WHERE key='built_at'");
  }
});
