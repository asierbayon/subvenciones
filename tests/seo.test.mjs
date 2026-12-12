import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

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
const { listingMetadata, siteUrl } = await import("../src/lib/seo.ts");
const { default: robots } = await import("../src/app/robots.ts");
const { default: sitemap } = await import("../src/app/sitemap.ts");
hooks.deregister();

test("crawler instructions point to a public sitemap without searches, case files or redirects", async () => {
  assert.equal(robots().sitemap, new URL("/sitemap.xml", siteUrl).href);
  const entries = await sitemap();
  const urls = new Set(entries.map(({ url }) => url));
  assert.equal(urls.size, entries.length);
  assert.ok(urls.size < 50000);
  for (const path of ["/", "/convocatorias", "/alertas", "/explorar/territorios", "/metodologia"]) {
    assert.ok(urls.has(new URL(path, siteUrl).href));
  }
  for (const url of urls) {
    assert.equal(new URL(url).origin, siteUrl.origin);
    assert.doesNotMatch(url, /[?#]|\/buscar|\/alertas\/casos/);
  }
});

test("pagination uses a distinct preview, while tracking and first-page aliases resolve to the clean URL", async () => {
  const preview = params => listingMetadata("/organismos", "Organismos", "Directorio", Promise.resolve(params));
  for (const page of ["1", "0", "2.5", "1e2", "9007199254740992", undefined]) {
    const meta = await preview({ page, utm_source: "test" });
    assert.equal(meta.alternates.canonical, new URL("/organismos", siteUrl).href);
    assert.equal(meta.robots, undefined);
  }
  const second = await preview({ page: "2", gclid: "test" });
  assert.equal(second.alternates.canonical, new URL("/organismos?page=2", siteUrl).href);
  assert.match(second.title, /Página 2/);
});

test("search, sorting and filters stay out of the index and preview URLs", async () => {
  for (const key of ["q", "sort", "ccaa", "tipo", "vista", "organismoExacto", "detector"]) {
    const meta = await listingMetadata("/concesiones", "Ayudas", "Listado", Promise.resolve({ [key]: "test-query", page: "2" }));
    assert.deepEqual(meta.robots, { index: false, follow: true });
    assert.doesNotMatch(JSON.stringify(meta), /test-query|page=2/);
  }
});
