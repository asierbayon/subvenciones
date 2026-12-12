import { test } from "node:test";
import assert from "node:assert/strict";
import { analyticsPreference, hasConsent, pageView } from "../src/lib/analytics.ts";

test("refusing analytics dismisses the banner for the same period as accepting", () => {
  const now = Date.now();
  const lifetime = 180 * 24 * 60 * 60 * 1000;
  assert.equal(analyticsPreference(null), "unset");
  assert.equal(analyticsPreference(String(now), now), "on");
  assert.equal(analyticsPreference(`off:${now}`, now), "off");
  assert.equal(hasConsent(`off:${now}`, now), false);
  assert.equal(analyticsPreference(`off:${now - lifetime}`, now), "unset");
  assert.equal(analyticsPreference(`off:${now + 1}`, now), "unset");
});

test("analytics requires an explicit, unexpired choice", () => {
  const now = Date.now();
  const lifetime = 180 * 24 * 60 * 60 * 1000;
  for (const value of [null, "", "yes", "NaN", String(now + 1), String(now - lifetime)]) {
    assert.equal(hasConsent(value, now), false);
  }
  assert.equal(hasConsent(String(now), now), true);
  assert.equal(hasConsent(String(now - lifetime + 1), now), true);
});

test("only known sections are sent, without record details or other URLs", () => {
  for (const [path, url] of [
    ["/", "/"],
    ["/buscar", "/buscar"],
    ["/beneficiarios/123/casos", "/beneficiarios"],
    ["/alertas/casos/abc", "/alertas"],
  ]) {
    assert.deepEqual(pageView(path, "id", "pagastu.es"), { website: "id", hostname: "pagastu.es", url });
  }
  for (const path of ["/unknown", "/private@example.org", "/buscar?q=secret", "/buscar#fragment"]) {
    assert.equal(pageView(path, "id", "pagastu.es"), false);
  }
});
