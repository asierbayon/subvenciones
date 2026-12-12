import { test } from "node:test";
import assert from "node:assert/strict";
import { caseDetector, DETECTOR_LINKS, investigationHref } from "../src/lib/case-labels.ts";

test("discovery details retain page and search terms without injecting other filters", () => {
  const list = { filters: { kind: "programme", q: "Ávila & León #1", sort: "recent" }, page: 5 };
  const detail = new URL(investigationHref(list, { key: "case", lead: "lead" }), "https://example.test");
  assert.equal(detail.pathname, "/alertas/casos/case");
  assert.equal(detail.searchParams.get("lead"), "lead");
  assert.equal(detail.searchParams.get("q"), list.filters.q);
  assert.equal(detail.searchParams.get("page"), "5");
  detail.searchParams.delete("lead");
  assert.equal(investigationHref(list), "/alertas" + detail.search);
});

test("case links retain filters and verified facts are filterable without a detector page", () => {
  const list = { scope: "review", detector: "case_verified_fact", page: 3 };
  const query = "?scope=review&detector=case_verified_fact&page=3";
  assert.equal(investigationHref(list, { key: "abc" }), "/alertas/casos/abc" + query);
  assert.equal(investigationHref(list), "/alertas" + query);
  assert.equal(investigationHref({ ...list, scope: "discover", page: 1 }), "/alertas");
  assert.equal(caseDetector("toString"), "");
  assert.equal(DETECTOR_LINKS.alert_recurrente, "/alertas/concentracion?repeticion=1");
  assert.equal(DETECTOR_LINKS.alert_outlier, "/alertas/estadistica?tipo=atipico");
});

test("programme evidence resolves public call codes and flags missing or ambiguous codes", async (t) => {
  const { DatabaseSync } = await import("node:sqlite");
  const { programmeEvidenceSql } = await import("../src/lib/programme-evidence.ts");
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec(`
    CREATE TABLE case_evidence (case_key, concesion_id, detector);
    CREATE TABLE programme_share_item (grant_id, pattern_key);
    CREATE TABLE programme_share (key, call_id);
    CREATE TABLE convocatoria (id, codigo_bdns);
    INSERT INTO case_evidence VALUES ('abc',1,'programme_share'), ('abc',2,'programme_share');
    INSERT INTO programme_share_item VALUES (1,'A'), (2,'A'), (1,'B'), (1,'C');
    INSERT INTO programme_share VALUES ('A',20), ('B',30), ('C',40);
    INSERT INTO convocatoria VALUES (20,'0051'), (30,'52'), (31,'52');
  `);
  assert.deepEqual(db.prepare(programmeEvidenceSql).all("abc").map(row => [row.call_id, row.codigo_bdns, row.code_count]),
    [[20, "0051", 1], [30, "52", 2], [40, null, 0]]);
});
