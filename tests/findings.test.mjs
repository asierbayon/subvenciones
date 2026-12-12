import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { evidenceDigest, findings, readEvidence, reviewedFindings } from "../src/lib/findings.ts";

function fixture() {
  const db = new DatabaseSync(":memory:");
  db.exec(`
    CREATE TABLE convocatoria (id INTEGER PRIMARY KEY, codigo_bdns TEXT, fecha TEXT);
    CREATE TABLE concesiones (
      id INTEGER PRIMARY KEY, id_convocatoria INTEGER, codigo_bdns TEXT, titulo TEXT,
      fecha TEXT, nif TEXT, beneficiario_nombre TEXT, importe REAL,
      organismo TEXT, organo TEXT, instrumento_slug TEXT
    );
    INSERT INTO convocatoria VALUES (1,'681012','2023-03-10'),(2,'704716','2023-06-22');
    INSERT INTO concesiones VALUES
      (31,1,'681012','A','2023-06-12','P0000000A','X',337.35,'O','','subvencion'),
      (15,2,'704716','B','2023-06-12','P0000000A','X',337.35,'O','','subvencion'),
      (22,2,'704716','B','2023-06-12','P0000000A','X',337.35,'O','','garantia');
  `);
  return db;
}

test("matching awards retain both IDs and exact cents, guarantees are excluded", () => {
  const db = fixture();
  const avila = findings.find(item => item.slug === "avila");
  const rows = readEvidence(db, avila);
  assert.deepEqual(rows.map(row => [row.id, row.cents]), [[15, 33735], [31, 33735]]);
  assert.deepEqual(readEvidence(db, { ...avila, ids: [31] }), [rows[1]]);
  assert.deepEqual(reviewedFindings(db), []); // Partial lists must not produce headlines.
  db.close();
});

test("a single cent, a corrected title, a changed recipient or a retraction invalidates a review", () => {
  const db = fixture();
  const avila = findings.find(item => item.slug === "avila");
  const digest = () => evidenceDigest(readEvidence(db, avila));
  const original = digest();
  for (const sql of [
    "UPDATE concesiones SET importe = 337.34 WHERE id = 15",
    "UPDATE concesiones SET titulo = 'Corregido' WHERE id = 31",
    "UPDATE concesiones SET nif = 'P0000001A' WHERE id = 31",
    "UPDATE convocatoria SET fecha = '2023-06-21' WHERE id = 2",
    "DELETE FROM concesiones WHERE id = 15",
  ]) {
    db.exec(`BEGIN; ${sql}`);
    assert.notEqual(digest(), original);
    db.exec("ROLLBACK");
  }
  assert.equal(digest(), original);
  db.close();
});

test("each story has a unique anchor, a review fingerprint and primary sources", () => {
  assert.equal(new Set(findings.map(f => f.slug)).size, findings.length);
  for (const finding of findings) {
    assert.match(finding.digest, /^[0-9a-f]{64}$/);
    assert.ok(finding.codes.length && finding.sources.length);
    for (const [, url] of finding.sources) assert.equal(new URL(url).protocol, "https:");
  }
});

// Run against the reviewed snapshot with node --env-file=.env.local --test tests/findings.test.mjs
test("the published comparisons reproduce the reviewed BDNS figures", { skip: !process.env.BDNS_DB }, () => {
  const db = new DatabaseSync(process.env.BDNS_DB, { readOnly: true });
  const stories = reviewedFindings(db);
  db.close();
  assert.deepEqual(stories.map(f => f.slug), findings.map(f => f.slug));
  const data = Object.fromEntries(stories.map(f => [f.slug, f.rows]));
  const sum = rows => rows.reduce((total, row) => total + row.cents, 0);
  const byCode = (rows, code) => rows.filter(row => row.code === code);
  const keys = rows => rows.map(row => [row.nif, row.date, row.cents]).sort();
  for (const { codes, rows } of stories) {
    assert.deepEqual(new Set(rows.map(row => row.code)), new Set(codes));
  }
  const sport = byCode(data.avila, "704716");
  assert.deepEqual(keys(sport), keys(byCode(data.avila, "681012")));
  assert.equal(new Set(sport.map(row => row.nif)).size, 45);
  assert.equal(sum(sport), 6039120);
  assert.equal(sport.filter(row => row.cents > 77500).length, 42);
  const social = byCode(data.palencia, "771020");
  assert.equal(social.length, 24);
  assert.equal(sum(social), 80887624);
  assert.deepEqual(keys(social), keys(byCode(data.palencia, "644125").filter(row => row.nif.startsWith("P"))));
  assert.equal(sum(data.deportes), 427500000);
  assert.equal(sum(data.cordoba), 12827532);
  assert.equal(sum(data.isterria), 11000000);
  assert.equal(sum(data.guadalajara), 4000000);
  assert.deepEqual(data.autoconsumo.map(row => row.cents), [3181815, 3181815]);
  assert.equal(sum(byCode(data.industria, "668780")), 102431178);
  assert.equal(sum(byCode(data.industria, "745878")), 102431177);
});
