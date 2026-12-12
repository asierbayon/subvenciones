import assert from "node:assert/strict";
import { createServer } from "node:http";
import { test } from "node:test";
import { withRateLimit } from "../server/rate-limit.mjs";

async function fixture(t, options) {
  let time = 0;
  const handle = withRateLimit((_req, res) => res.end("ok"), { now: () => time, ...options });
  const server = createServer(handle);
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());
  const origin = `http://127.0.0.1:${server.address().port}`;
  return {
    advance(ms) { time += ms; },
    async request(path, forwarded, headers = {}) {
      if (forwarded) headers["x-forwarded-for"] = forwarded;
      const response = await fetch(origin + path, { headers });
      await response.text();
      return response;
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
  for (let i = 2; i < 150; i++) await request("/icon.svg");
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
