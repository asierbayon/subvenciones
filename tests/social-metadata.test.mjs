import { test } from "node:test";
import assert from "node:assert/strict";

// Run against a production build with TEST_SITE_URL=http://127.0.0.1:43123.
// SITE_URL is the public address configured at build time, not the test server.
const server = process.env.TEST_SITE_URL;
const publicBase = process.env.SITE_URL || "https://pagastu.es";

for (const [path, title] of [
  ["/", "PagasTú.es"],
  ["/alertas/puertas-giratorias?tipo=durante", "Puertas giratorias"],
  ["/alertas/puertas-giratorias/consejos", "Subvenciones y antiguos cargos públicos"],
]) {
  test(`Social preview in the initial head for ${path}`, { skip: !server }, async () => {
    const response = await fetch(new URL(path, server), { headers: { "user-agent": "Twitterbot/1.0" } });
    assert.equal(response.status, 200);
    const [head] = (await response.text()).split("</head>");
    const tags = new Map();
    for (const [tag] of head.matchAll(/<(?:meta|link)\s[^>]+>/g)) {
      const attrs = Object.fromEntries(Array.from(tag.matchAll(/([\w-]+)="([^"]*)"/g), m => [m[1], m[2]]));
      tags.set(attrs.property || attrs.name || attrs.rel, attrs.content || attrs.href);
    }

    const canonical = new URL(path.split("?")[0], publicBase);
    for (const field of ["canonical", "og:url"]) {
      assert.equal(new URL(tags.get(field)).href, canonical.href, field);
    }
    assert.equal(tags.get("og:site_name"), "PagasTú.es");
    assert.equal(tags.get("og:locale"), "es_ES");
    assert.equal(tags.get("og:type"), "website");
    assert.equal(tags.get("twitter:card"), "summary_large_image");
    assert.ok(tags.get("og:title")?.startsWith(title));
    assert.ok(tags.get("og:description"));
    assert.equal(new URL(tags.get("og:image")).origin, canonical.origin);
    assert.ok(tags.get("og:image:alt")?.trim());
    for (const field of ["title", "description", "image", "image:alt"]) {
      assert.equal(tags.get(`twitter:${field}`), tags.get(`og:${field}`), field);
    }
  });
}
