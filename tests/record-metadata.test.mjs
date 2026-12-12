import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      return nextResolve(new URL(`../src/${specifier.slice(2)}.ts`, import.meta.url).href, context);
    }
    return nextResolve(specifier, context);
  },
});
const { beneficiaryMetadata, callMetadata, grantMetadata } = await import("../src/lib/record-metadata.ts");
hooks.deregister();

const entity = { id: 42, nif: "P4407400C", nombre: "Ayuntamiento de Cedrillas", nConcesiones: 1 };
const grant = {
  id: 91, nif: entity.nif, beneficiarioNombre: entity.nombre, fecha: "2025-03-12",
  importe: 100.75, instrumento: "Garantías", organismo: "Diputación Provincial de Teruel",
};

test("public records retain distinct canonicals, grant instruments and precise amounts", () => {
  const profile = beneficiaryMetadata(entity);
  assert.match(String(profile.alternates.canonical), /\/beneficiarios\/42$/);
  assert.match(profile.description, /1 concesión para Ayuntamiento de Cedrillas/);
  const award = grantMetadata(grant);
  assert.match(String(award.alternates.canonical), /\/concesiones\/91$/);
  assert.match(award.title, /Garantía de 100,75\s€ · Ayuntamiento de Cedrillas/);
  assert.match(award.description, /2025.*Diputación Provincial de Teruel/);
  assert.doesNotMatch(JSON.stringify([profile, award]), /P4407400C/);
});

test("personal, uncertain and redacted recipients are not identified or indexed in previews", () => {
  for (const [nif, name] of [["12345678Z", "Persona"], ["", "Persona"], ["X1234567L", "Persona"],
    [entity.nif, "Persona 12345678Z"], [entity.nif, entity.nif]]) {
    for (const meta of [
      beneficiaryMetadata({ ...entity, nif, nombre: name }),
      grantMetadata({ ...grant, nif, beneficiarioNombre: name }),
    ]) {
      assert.equal(meta.robots.index, false);
      assert.equal(meta.alternates, undefined);
      assert.doesNotMatch(JSON.stringify(meta), /Persona|1234567|P4407400C/);
    }
  }
});

test("metadata keeps the BDNS reference searchable without exposing embedded personal IDs", () => {
  const call = callMetadata({
    codigoBdns: "98765", titulo: "Ayudas   a 12345678Z " + "educación ".repeat(50),
    organismo: "Consejería de Educación", fecha: null, nConcesiones: 0,
  });
  assert.match(String(call.alternates.canonical), /\/convocatorias\/98765$/);
  assert.match(call.title, /^BDNS 98765 · Ayudas a /);
  assert.ok(call.title.length < 80);
  assert.match(call.description, /Sin concesiones en el archivo/);
  assert.doesNotMatch(JSON.stringify(call), /12345678Z|undefined|—/);
});
