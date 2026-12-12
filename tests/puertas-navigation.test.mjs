import { test } from "node:test";
import assert from "node:assert/strict";
import { ALERT_LINKS, MAIN_LINKS, currentSection } from "../src/components/nav-items.ts";

test("Puertas giratorias stays under Indicadores without a duplicate primary link", () => {
  const puertas = "/alertas/puertas-giratorias";
  assert.equal(MAIN_LINKS.some(link => link.href === puertas), false);
  assert.equal(ALERT_LINKS.find(link => link.href === puertas)?.label, "Puertas giratorias");
  for (const [path, section] of [
    [puertas, "/alertas/detectores"],
    [puertas + "/consejos", "/alertas/detectores"],
    ["/alertas", "/alertas"],
    ["/alertas/casos/123", "/alertas"],
    ["/alertas/vinculos", "/alertas/detectores"],
    ["/alertas/detectores", "/alertas/detectores"],
    ["/beneficiarios/123", "/explorar"],
  ]) {
    const current = MAIN_LINKS.filter(link => link.href === currentSection(path));
    assert.deepEqual(current.map(link => link.href), [section]);
  }
});
