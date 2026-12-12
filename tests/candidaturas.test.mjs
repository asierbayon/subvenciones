import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { candidatura } from "../src/lib/candidaturas.ts";

const cargo = {
  rol: "alcalde",
  politicoNombre: "Josep Sala Leal",
  municipio: "Forallac",
  mandatoDesde: "2015-06-13",
  mandatoHasta: "2023-06-16",
  partido: "C. ELECTORAL",
};

test("electoral aliases resolve to a local logo without splitting coalitions", () => {
  for (const [partido, logo] of [["P.P.", "pp"], ["C's", "cs"], ["ERC - AM", "erc"], ["PSOE-A", "psoe-a"]]) {
    const lista = candidatura({ ...cargo, partido });
    assert.equal(lista.logo, logo);
    assert.ok(existsSync(new URL(`../public/partidos/${logo}.webp`, import.meta.url)));
    assert.equal(lista.fuente2019, undefined);
  }
  const partido = "Otra lista - ERC";
  assert.deepEqual(candidatura({ ...cargo, partido }), { nombre: partido });
  assert.equal(candidatura({ ...cargo, partido: "" }), null);
});

test("a generic coalition label requires a documented mayor, municipality and term", () => {
  assert.equal(candidatura(cargo).logo, "junts");
  assert.match(candidatura(cargo).fuente2019, /^https:\/\//);
  for (const change of [{ rol: "concejal" }, { municipio: "Salt" }, { politicoNombre: "Otra persona" },
    { mandatoHasta: "2019-06-14" }, { mandatoDesde: "" }]) {
    assert.equal(candidatura({ ...cargo, ...change }), null);
  }
  assert.equal(candidatura({ ...cargo, partido: "CiU" }).logo, "ciu");
});

test("a local list's logo is only used in its municipality", () => {
  const partido = "PODEMOS-IU-CxASTURIES";
  assert.equal(candidatura({ ...cargo, partido, municipio: "Avilés" }).logo, "cambia-aviles");
  assert.deepEqual(candidatura({ ...cargo, partido }), { nombre: partido });
});
