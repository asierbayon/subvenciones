import assert from "node:assert/strict";
import { createServer } from "node:http";
import { test } from "node:test";
import { sendServerError } from "../server/error-response.mjs";
import { withRateLimit } from "../server/rate-limit.mjs";

async function fixture(t, options, handler = (_req, res) => res.end("ok")) {
  let time = 0;
  const handle = withRateLimit(handler, { now: () => time, ...options });
  const server = createServer(handle);
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());
  const origin = `http://127.0.0.1:${server.address().port}`;
  return {
    advance(ms) { time += ms; },
    async request(path, forwarded, headers = {}) {
      if (forwarded) headers["x-forwarded-for"] = forwarded;
      const response = await fetch(origin + path, { headers });
      return { status: response.status, headers: response.headers, body: await response.text() };
    },
  };
}

test("search and generated JPEGs share a burst across queries, with gradual recovery", async t => {
  const { request, advance } = await fixture(t, { trustedProxy: "192.0.2.200" });
  for (let i = 0; i < 10; i++) {
    assert.equal((await request(`/buscar?q=${i}`, `192.0.2.${i}`)).status, 200);
  }
  const blocked = await request("/og/convocatorias/123.jpg", "192.0.2.100");
  assert.equal(blocked.status, 429);
  assert.equal(blocked.headers.get("retry-after"), "2");
  assert.match(blocked.headers.get("cache-control"), /no-store/);
  assert.equal((await request("/explorar")).status, 200);
  advance(1999);
  assert.equal((await request("/buscar.rsc")).headers.get("retry-after"), "1");
  advance(1);
  assert.equal((await request("/buscar")).status, 200);
  assert.equal((await request("/buscar")).status, 429);
});

test("rate-limited document requests get a static retry page, other clients keep plain text", async t => {
  const { request } = await fixture(t);
  for (let i = 0; i < 10; i++) await request("/buscar");
  const page = await request("/buscar?q=private-query", null, { Accept: "text/html,application/xhtml+xml,*/*;q=0.8" });
  assert.equal(page.status, 429);
  assert.equal(page.headers.get("content-type"), "text/html; charset=utf-8");
  assert.equal(page.headers.get("retry-after"), "2");
  assert.equal(page.headers.get("cache-control"), "private, no-store");
  assert.match(page.body, /Error 429/);
  assert.match(page.body, /Reintentar/);
  assert.doesNotMatch(page.body, /private-query/);
  for (const headers of [{}, { Accept: "text/html", RSC: "1" }, { Accept: "application/json,text/html;q=0" }]) {
    const response = await request("/buscar", null, headers);
    assert.equal(response.status, 429);
    assert.equal(response.headers.get("content-type"), "text/plain; charset=utf-8");
    assert.equal(response.body, "Demasiadas solicitudes. Vuelve a intentarlo en unos segundos.");
  }
});

test("server failures also offer a standalone document only for HTML requests", async t => {
  const { request } = await fixture(t, {}, (req, res) => sendServerError(req, res, 500, { "Cache-Control": "no-store" }));
  const page = await request("/", null, { Accept: "text/html" });
  assert.equal(page.status, 500);
  assert.equal(page.headers.get("cache-control"), "no-store");
  assert.match(page.body, /Error 500/);
  assert.equal((await request("/")).body, "Error interno del servidor.");
});

test("pages include RSC prefetches and image optimization, with separate static capacity", async t => {
  const { request, advance } = await fixture(t);
  for (let i = 0; i < 40; i++) {
    assert.equal((await request(`/beneficiarios/${i}`)).status, 200);
  }
  for (const path of ["/", "/_next/image?url=x", "/alertas/casos/a.jpg"]) {
    const response = await request(path, null, { RSC: "1", "Next-Router-Prefetch": "1" });
    assert.equal(response.status, 429);
  }
  assert.equal((await request("/_next/static/chunks/main.js")).status, 200);
  assert.equal((await request("/pagastu/archivo.webp")).status, 200);
  assert.equal((await request("/pagastu/error.webp")).status, 200);
  for (let i = 3; i < 150; i++) await request("/icon.svg");
  assert.equal((await request("/favicon.ico")).status, 429);
  advance(500);
  assert.equal((await request("/")).status, 200);
  assert.equal((await request("/favicon.ico")).status, 200);
});

test("only a trusted peer can identify clients and only the rightmost address counts", async t => {
  const { request } = await fixture(t, { trustedProxy: "127.0.0.1" });
  for (let i = 0; i < 10; i++) {
    const response = await request("/buscar", `192.0.2.${i}, 203.0.113.1`);
    assert.equal(response.status, 200);
  }
  assert.equal((await request("/buscar", "::ffff:203.0.113.1")).status, 429);
  assert.equal((await request("/buscar", "203.0.113.2")).status, 200);
  for (let i = 0; i < 10; i++) {
    assert.equal((await request("/buscar", `2001:db8::${i}`)).status, 200);
  }
  assert.equal((await request("/buscar", "2001:0db8:0:0::a")).status, 429);
  assert.equal((await request("/buscar", "2001:db8:0:1::a")).status, 200);
  for (let i = 0; i < 10; i++) await request("/buscar", `192.0.2.${i}, invalid`);
  assert.equal((await request("/buscar")).status, 429);
});

test("at capacity new addresses share a bucket until idle entries expire", async t => {
  const { request, advance } = await fixture(t, { trustedProxy: "127.0.0.1", maxClients: 1 });
  for (let i = 0; i < 10; i++) {
    assert.equal((await request("/buscar", "192.0.2.1")).status, 200);
    assert.equal((await request("/buscar", `192.0.2.${i + 2}`)).status, 200);
  }
  assert.equal((await request("/buscar", "192.0.2.100")).status, 429);
  assert.equal((await request("/buscar", "192.0.2.1")).status, 429);
  advance(30_000);
  for (let i = 0; i < 10; i++) await request("/buscar", "192.0.2.100");
  assert.equal((await request("/buscar", "192.0.2.1")).status, 200);
});
