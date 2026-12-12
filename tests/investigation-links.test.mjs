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
