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
const { buildTerritories, findTerritories, getTerritories, recentGrants } = await import("../src/lib/territories.ts");
hooks.deregister();

const places = buildTerritories([
  "MADRID", "COMUNIDAD DE MADRID", "ESTADO", "OTROS", "BILBAO", "DIPUTACIÓN FORAL DE BIZKAIA",
  "PAÍS VASCO", "CABILDO INSULAR DE TENERIFE", "ALICANTE/ALACANT", "TORRENT", "CIUDAD AUTÓNOMA DE CEUTA",
].map((administration, i) => ({
  administration, grants: 1, calls: 2, cash: i + 1, from: "2024-01-01", to: "2025-02-01",
})));

test("rolls up each granting authority once, keeping different levels distinct", () => {
  assert.equal(places.get("municipio-28079").cash, 1);
  assert.equal(places.get("provincia-28").cash, 1);
  assert.equal(places.get("ccaa-comunidad-de-madrid").cash, 3);
  assert.equal(places.get("municipio-48020").cash, 5);
  assert.equal(places.get("provincia-48").cash, 11);
  assert.equal(places.get("ccaa-pais-vasco").cash, 18);
  assert.equal(places.get("provincia-38").cash, 8);
  assert.equal(places.get("municipio-03014").cash, 9);
  assert.equal(places.get("ccaa-ceuta").cash, 11);
  const roots = [...places.values()].filter(p => !p.parent);
  assert.equal(roots.length, 19);
  assert.equal(roots.reduce((n, p) => n + p.grants, 0), 8);
});

test("search handles accents, reordered articles, bilingual names, INE codes and homonyms", () => {
  for (const [q, key] of [["a coruna","municipio-15030"], ["san sebastian","municipio-20069"],
    ["Euskadi","ccaa-pais-vasco"], ["L'Hospitalet de Llobregat","municipio-08101"], ["01059","municipio-01059"]]) {
    assert.ok(findTerritories(places, q).some(p => p.key === key), q);
  }
  assert.deepEqual(new Set(findTerritories(places, "Madrid").slice(0, 3).map(p => p.key)),
    new Set(["ccaa-comunidad-de-madrid", "provincia-28", "municipio-28079"]));
  const torrents = findTerritories(places, "Torrent").filter(p => p.name === "Torrent");
  assert.equal(torrents.length, 2);
  assert.ok(torrents.every(p => p.grants === 0));
  assert.deepEqual(findTerritories(places, "---"), []);
});

if (process.env.TEST_TERRITORY_SNAPSHOT && process.env.BDNS_DB) test("read-only snapshot returns recent grants and active territories", async () => {
  const index = await getTerritories();
  const active = [...index.values()].filter(p => p.authorities.length);
  console.log("Active by level", Object.entries(Object.groupBy(active, p => p.level)).map(([level, p]) => [level, p.length]));
  for (const key of ["municipio-48020", "provincia-08", "ccaa-andalucia", "municipio-28079"]) {
    const place = index.get(key);
    const rows = await recentGrants(place);
    assert.equal(rows.length, 6);
    assert.equal(rows[0].date, place.to);
    assert.ok(rows.every(r => place.authorities.some(a => a.name === r.authority)));
  }
});
