import { test } from "node:test";
import assert from "node:assert/strict";
import { MAIN_LINKS, currentSection } from "../src/components/nav-items.ts";

test("Puertas giratorias has its own primary link and keeps related sections distinct", () => {
  const puertas = "/alertas/puertas-giratorias";
  for (const [path, section] of [
    [puertas, puertas],
    ["/alertas", "/alertas"],
    ["/alertas/casos/123", "/alertas"],
    ["/alertas/vinculos", "/alertas/detectores"],
    ["/alertas/detectores", "/alertas/detectores"],
    ["/beneficiarios/123", "/explorar"],
  ]) {
    const current = MAIN_LINKS.filter(link => link.href === currentSection(path));
    assert.deepEqual(current.map(link => link.href), [section]);
    if (path === puertas) assert.equal(current[0].label, "Puertas giratorias");
  }
});
