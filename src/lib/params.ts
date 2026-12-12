import { parsePageNumber } from "@/lib/page-number";

export type Direction = "asc" | "desc";
export type Vista = "subvencion" | "garantia" | "todos";

export type Filters = {
  q: string;
  ccaa: string;
  sector: string;
  tipo: string;
  instrumento: string;
  organismo: string;
  organismoExacto: string;
  organismoNormalizado: string;
  desde: string;
  hasta: string;
  importeMin: string;
  importeMax: string;
  mrr: boolean;
  muestraEstadistica: boolean;
  vista: Vista;
  page: number;
  sort: string;
  dir: Direction;
};

export type SearchParams = Record<string, string | string[] | undefined>;

const first = (params: SearchParams, key: string) => {
  const value = params[key];
  if (Array.isArray(value)) {
    return value[0] ?? "";
  }
  return value ?? "";
};

export const parseFilters = (params: SearchParams, fallbackSort = "fecha"): Filters => {
  const page = parsePageNumber(first(params, "page"));
  const dir: Direction = first(params, "dir") === "asc" ? "asc" : "desc";
  const vistaRaw = first(params, "vista");
  const vista: Vista = vistaRaw === "todos" || vistaRaw === "garantia" ? vistaRaw : "subvencion";
  const sort = first(params, "sort").trim() || fallbackSort;
  return {
    q: first(params, "q").trim(),
    ccaa: first(params, "ccaa").trim(),
    sector: first(params, "sector").trim(),
    tipo: first(params, "tipo").trim(),
    instrumento: first(params, "instrumento").trim(),
    organismo: first(params, "organismo").trim(),
    organismoExacto: first(params, "organismoExacto").trim(),
    organismoNormalizado: first(params, "organismoNormalizado").trim(),
    desde: first(params, "desde").trim(),
    hasta: first(params, "hasta").trim(),
    importeMin: first(params, "min").trim(),
    importeMax: first(params, "max").trim(),
    mrr: first(params, "mrr") === "1",
    muestraEstadistica: first(params, "muestraEstadistica") === "1",
    vista,
    page,
    sort,
    dir,
  };
};

export const toQuery = (filters: Filters, patch: Partial<Filters> = {}, defaultSort = "fecha") => {
  const next = { ...filters, ...patch };
  const params = new URLSearchParams();
  const write = (key: string, value: string) => {
    if (value) {
      params.set(key, value);
    }
  };
  write("q", next.q);
  write("ccaa", next.ccaa);
  write("sector", next.sector);
  write("tipo", next.tipo);
  write("instrumento", next.instrumento);
  write("organismo", next.organismo);
  write("organismoExacto", next.organismoExacto);
  write("organismoNormalizado", next.organismoNormalizado);
  write("desde", next.desde);
  write("hasta", next.hasta);
  write("min", next.importeMin);
  write("max", next.importeMax);
  if (next.muestraEstadistica) params.set("muestraEstadistica", "1");
  if (next.mrr) {
    params.set("mrr", "1");
  }
  if (next.vista === "todos" || next.vista === "garantia") {
    params.set("vista", next.vista);
  }
  if (next.page > 1) {
    params.set("page", String(next.page));
  }
  if (next.sort && next.sort !== defaultSort) {
    params.set("sort", next.sort);
  }
  if (next.dir === "asc") {
    params.set("dir", next.dir);
  }
  const query = params.toString();
  if (!query) {
    return "";
  }
  return `?${query}`;
};

export const isoDate = (value: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }
  const date = new Date(value + "T00:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? value : null;
};

export const amountParam = (value: string) => {
  const text = value.trim();
  // Spanish thousands separators and decimal commas, plus ungrouped
  // decimal points for links. Preserve the existing 1.000 = 1000 convention.
  const grouped = /^[+-]?\d{1,3}([.\s])\d{3}(?:\1\d{3})*(?:,\d+)?$/.test(text);
  if (!grouped && !/^[+-]?(?:\d+|\d*[.,]\d+)$/.test(text)) return null;
  const normalized = grouped ? text.replace(/[.\s]/g, "") : text;
  const number = Number(normalized.replace(",", "."));
  return Number.isFinite(number) ? number : null;
};

export const rangeError = (filters: Filters) => {
  const { desde, hasta, importeMin, importeMax } = filters;
  if ((desde && !isoDate(desde)) || (hasta && !isoDate(hasta))) {
    return "Revisa las fechas. Usa el formato AAAA-MM-DD.";
  }
  if (desde && hasta && desde > hasta) return "La fecha inicial debe ser anterior o igual a la final.";
  const min = amountParam(importeMin);
  const max = amountParam(importeMax);
  if ((importeMin && min === null) || (importeMax && max === null)) {
    return "Revisa los importes. Escribe solo la cifra, por ejemplo 1.250,50.";
  }
  if (min !== null && max !== null && min > max) return "El importe mínimo no puede superar el máximo.";
  return null;
};
