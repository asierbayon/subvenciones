import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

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
const { searchAuthorities, getAuthority } = await import("../src/lib/authority.ts");
hooks.deregister();

const snapshot = process.env.TEST_AUTHORITY_SNAPSHOT === "1" ? test : test.skip;

snapshot("search matches individual bodies and their administration without merging departments", async () => {
  const agency = await searchAuthorities(" idae ", 1);
  assert.ok(agency.rows.some(row => row.body.includes("(IDAE)")));
  const ministry = await searchAuthorities("transicion ecologica", 1);
  assert.ok(ministry.rows.some(row => row.key === agency.rows.find(r => r.body.includes("(IDAE)")).key));
  assert.ok(ministry.rows.some(row => row.body.includes("POLÍTICA ENERGÉTICA")));
  assert.ok((await searchAuthorities("Estado", 1)).rows.some(row => row.administration === "ESTADO"));
  assert.equal((await searchAuthorities("%%", 1)).total, 0);
});

snapshot("rank and comparison scale stay consistent across result pages", async () => {
  const first = await searchAuthorities("ayuntamiento", 1);
  const next = await searchAuthorities("ayuntamiento", 2);
  assert.equal(next.offset, first.rows.length);
  assert.equal(next.maxCash, first.rows[0].cash);
  assert.ok(first.rows.at(-1).cash >= next.rows[0].cash);
  assert.equal(new Set([...first.rows, ...next.rows].map(r => r.key)).size, 40);
});

snapshot("a profile with only calls opens on calls but respects explicit tabs", async () => {
  const result = await searchAuthorities("fundacion sepi", 1);
  const row = result.rows.find(r => !r.grants && r.calls);
  assert.ok(row);
  const profile = await getAuthority(row.key, "", 1);
  assert.equal(profile.tab, "convocatorias");
  assert.ok(profile.rows.length > 0);
  assert.equal((await getAuthority(row.key, "concesiones", 1)).total, 0);
});
