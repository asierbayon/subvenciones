import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    return nextResolve(specifier === "./redact-identifiers" ? "./redact-identifiers.ts" : specifier, context);
  },
});
const { appointmentEvidence, matchEvidence } = await import("../src/lib/match-evidence.ts");
hooks.deregister();

test("appointment evidence keeps all grants and contracts but only public fields and links", () => {
  const url = "https://example.test/contrato";
  const unsafe = "https://example.test/?nif=12345678%5A";
  const evidence = appointmentEvidence({
    confianzaNombre: 42,
    fuentePoliticoUrl: unsafe,
    fuenteUrl: "https://example.test/anuncio",
    items: [
      { clase: "contrato", ref: "unused", url },
      { clase: "contrato", ref: "unused", url: unsafe },
      ...Array.from({ length: 20 }, (_, i) => ({ clase: "ayuda", ref: String(i + 1), titulo: "12345678Z", url: unsafe })),
    ],
  });
  assert.equal(evidence.items.length, 22);
  assert.equal(evidence.items[0].url, url);
  assert.equal(evidence.items.at(-1).ref, "20");
  assert.equal(evidence.fuenteUrl, "https://example.test/anuncio");
  assert.doesNotMatch(JSON.stringify(evidence), /12345678|unused|confianzaNombre/);
});

test("company matches pass only the twelve displayed examples and retain the full count", () => {
  const items = Array.from({ length: 50 }, (_, i) => ({ concesionId: i + 1, codigoBdns: "unused" }));
  const evidence = matchEvidence({ n: items.length, items, fuenteUrl: "javascript:void(0)" });
  assert.equal(evidence.n, 50);
  assert.deepEqual(evidence.items.map(item => item.concesionId), items.slice(0, 12).map(item => item.concesionId));
  assert.doesNotMatch(JSON.stringify(evidence), /unused|javascript:/);
});
