import { readFileSync } from "node:fs";
import { join } from "node:path";
import { listTerritorialAuthorities } from "@/lib/authority";
import { asNumber, asNumberOrNull, asString, getDb } from "@/lib/db";
import { redactPersonalIdentifiers } from "@/lib/redact-identifiers";
import { fold } from "@/lib/utils";

type Authority = NonNullable<Awaited<ReturnType<typeof listTerritorialAuthorities>>>[number];
export type Territory = {
  key: string;
  name: string;
  level: "Municipio" | "Provincia" | "Comunidad autónoma" | "Ciudad autónoma";
  parent?: Territory;
  children: Territory[];
  authorities: Authority[];
  cash: number;
  grants: number;
  calls: number;
  from: string;
  to: string;
  terms: string[];
};

const aliases: Record<string, string[]> = {
  "País Vasco": ["Euskadi"], "Cataluña": ["Catalunya"],
  "Comunitat Valenciana": ["Comunidad Valenciana"], "Illes Balears": ["Islas Baleares", "Baleares"],
  Asturias: ["Principado de Asturias"], Navarra: ["Comunidad Foral de Navarra"],
  Gipuzkoa: ["Guipúzcoa", "Guipuzkoa"], Bizkaia: ["Vizcaya"], Álava: ["Araba"],
  Alicante: ["Alacant"], Valencia: ["València"], Castellón: ["Castelló"],
  Girona: ["Gerona"], Lleida: ["Lérida"], Ourense: ["Orense"], "A Coruña": ["La Coruña"],
};

const islands: Record<string, string[]> = {
  "07": ["Consejo Insular de Mallorca", "Consejo Insular de Menorca", "Consell Insular d’Eivissa", "Consell Insular de Formentera"],
  "35": ["Gran Canaria", "Fuerteventura", "Lanzarote"].map(name => "Cabildo Insular de " + name),
  "38": ["Tenerife", "La Gomera", "La Palma", "El Hierro"].map(name => "Cabildo Insular de " + name),
};

const localName = (raw: string) => raw.split("/").map(part => {
  const [base, article] = part.trim().split(", ");
  if (!article) return base;
  return article[0].toUpperCase() + article.slice(1) + (article.endsWith("'") ? "" : " ") + base;
}).join("/");

export function buildTerritories(authorities: Authority[]) {
  const places = new Map<string, Territory>();
  const administrations = new Map<string, Territory>();
  const councils = new Map<string, Territory | null>();
  const create = (key: string, name: string, level: Territory["level"], parent?: Territory) => {
    const place: Territory = {
      key, name, level, parent, children: [], authorities: [], cash: 0, grants: 0, calls: 0, from: "", to: "",
      terms: [name, ...name.split("/"), ...(aliases[name] ?? [])].map(fold),
    };
    places.set(key, place);
    parent?.children.push(place);
    return place;
  };

  const provinces: Record<string, [string, string]> = JSON.parse(
    readFileSync(join(process.cwd(), "pipeline/vendor/provincias.json"), "utf8")
  );
  for (const [code, [name, region]] of Object.entries(provinces)) {
    const key = "ccaa-" + fold(region).toLowerCase().replaceAll(" ", "-");
    const city = code === "51" || code === "52";
    const community = places.get(key) ?? create(key, region, city ? "Ciudad autónoma" : "Comunidad autónoma");
    for (const term of community.terms) administrations.set(term, community);
    if (city) {
      administrations.set(fold("Ciudad Autónoma de " + name), community);
      continue;
    }
    const province = create("provincia-" + code, name, "Provincia", community);
    for (const term of province.terms) {
      for (const prefix of ["DIPUTACION PROV DE ", "DIPUTACION PROVINCIAL DE ", "DIPUTACION FORAL DE "]) {
        administrations.set(prefix + term, province);
      }
    }
    for (const island of islands[code] ?? []) administrations.set(fold(island), province);
  }

  // The first four fields in the INE file are numeric. The final one may contain commas.
  const csv = readFileSync(join(process.cwd(), "pipeline/vendor/municipios.csv"), "utf8");
  for (const line of csv.trim().split(/\r?\n/).slice(1)) {
    const [code, provinceCode, , , ...fields] = line.split(",");
    const province = places.get("provincia-" + provinceCode);
    if (!province) continue; // Ceuta and Melilla each have one page.
    const name = localName(fields.join(",").replace(/^"|"$/g, ""));
    const town = create("municipio-" + code, name, "Municipio", province);
    town.terms.push(code);
    for (const term of name.split("/").map(fold)) {
      // A homonym stays unresolved, even if only one town has awards.
      councils.set(term, councils.has(term) && councils.get(term) !== town ? null : town);
    }
  }

  for (const authority of authorities) {
    const name = authority.administration;
    const candidates = localName(name).split("/").map(part => councils.get(fold(part)));
    let place = administrations.get(fold(name)) ??
      (new Set(candidates.filter(Boolean)).size === 1 ? candidates.find(Boolean) : null);
    while (place) {
      place.authorities.push(authority);
      place.cash += authority.cash;
      place.grants += authority.grants;
      place.calls += authority.calls;
      if (authority.from && (!place.from || authority.from < place.from)) place.from = authority.from;
      if (authority.to > place.to) place.to = authority.to;
      place = place.parent;
    }
  }
  return places;
}

// The server opens one immutable BDNS snapshot for the lifetime of the process.
let catalogue: Map<string, Territory> | undefined;
export async function getTerritories() {
  await getDb();
  if (!catalogue) {
    const authorities = await listTerritorialAuthorities();
    if (!authorities) return null;
    catalogue = buildTerritories(authorities);
  }
  return catalogue;
}

export function findTerritories(places: Map<string, Territory>, q: string) {
  const term = fold(q);
  if (!term) return [];
  const hits = [];
  for (const place of places.values()) {
    if (!place.terms.some(t => t.includes(term))) continue;
    const regionalName = !place.parent && place.terms.some(t => t.endsWith(" DE " + term));
    const rank = regionalName || place.terms.includes(term) ? 0 : place.terms.some(t => t.startsWith(term)) ? 1 : 2;
    hits.push({ place, rank });
  }
  return hits.sort((a, b) => a.rank - b.rank || b.place.grants - a.place.grants ||
    a.place.name.localeCompare(b.place.name, "es")).map(hit => hit.place);
}

export async function recentGrants(place: Territory) {
  const db = await getDb();
  const limit = 6;
  // Use the indexed dates and stop once the remaining authorities cannot enter the top six.
  const latest = db.prepare(`SELECT id, fecha FROM concesion WHERE organismo_id=? AND fecha IS NOT NULL
    ORDER BY fecha DESC, id ASC LIMIT ?`);
  let rows: {id: number; date: string}[] = [];
  for (const authority of [...place.authorities].sort((a, b) => b.to.localeCompare(a.to))) {
    if (!authority.to || (rows.length === limit && authority.to < rows[limit - 1].date)) break;
    for (const row of latest.all(authority.id, limit)) {
      rows.push({ id: asNumber(row.id), date: asString(row.fecha) });
    }
    rows = rows.sort((a, b) => b.date.localeCompare(a.date) || a.id - b.id).slice(0, limit);
  }
  const details = db.prepare(`SELECT importe, instrumento, titulo, organismo, beneficiario_nombre
    FROM concesiones WHERE id=?`);
  return rows.map(({id, date}) => {
    const row = details.get(id)!;
    return {
      id, date, amount: asNumberOrNull(row.importe), instrument: asString(row.instrumento),
      title: redactPersonalIdentifiers(asString(row.titulo)),
      authority: redactPersonalIdentifiers(asString(row.organismo)),
      beneficiary: redactPersonalIdentifiers(asString(row.beneficiario_nombre)),
    };
  });
}
