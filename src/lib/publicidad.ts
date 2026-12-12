import books from "./publicidad-madrid.json" with { type: "json" };

export const channels = ["Internet", "Radio", "Prensa"] as const;
export type Channel = typeof channels[number];
export const before = [2017, 2018];
export const after = [2020, 2021];
export const later = [2021, 2022];
export const sources = books.map(({ year, url, sheet }) => ({ year, url, sheet }));

// Exact aliases within a channel. Keep publishers, packages and special editions separate.
const aliases: Record<Channel, Record<string, string[]>> = {
  Internet: {
    "elDiario.es": ["ELDIARIO", "ELDIARIO.ES"],
    "El Confidencial": ["ELCONFIDENCIAL", "ELCONFIDENCIAL.COM"],
    "El Español": ["ELESPAÑOL", "ELESPAÑOL.COM"],
    "La Razón": ["RAZON, LA (DIGITAL)", "LARAZON.ES"],
    "Vozpópuli": ["VOZPOPULI", "VOZPOPULI.COM"],
    "Libertad Digital": ["LIBERTAD DIGITAL", "LIBERTADDIGITAL.COM"],
    "Periodista Digital": ["PERIODISTA DIGITAL (INTERNET)", "PERIODISTADIGITAL.COM"],
    "Madridiario": ["MADRIDIARIO", "MADRIDIARIO.ES"],
    "Diariocrítico": ["DIARIOCRITICO", "DIARIOCRITICO.COM"],
    "ESdiario": ["ESDIARIO", "ESDIARIO.COM", "ESDIARIO.ES"],
  },
  Radio: {
    "COPE Madrid": ["COPE MADRID FM+OM", "COPE MADRID OM Y FM"],
    "Los 40 Madrid": ["40 MADRID", "LOS40 MADRID"],
    "Radio Marca Madrid": ["R.MARCA MADRID", "RADIO MARCA MADRID"],
    "Rock FM Madrid": ["ROCK FM MADRID", "ROCKFM MADRID"],
    "Onda Cero Madrid": ["ONDA CERO MADRID OM Y FM", "ONDA CERO MADRID FM"],
    "Pepe Radio": ["PEPE RADIO", "PEPE RADIO MADRID"],
    "Top Radio": ["TOP RADIO", "TOP RADIO MADRID"],
    "Radio Tentación": ["RADIO TENTACION", "TENTACION FM"],
    "Radio Libertad": ["RADIO LIBERTAD", "RADIO LIBERTAD MADRID"],
  },
  Prensa: {
    "El País · Madrid": ["EL PAIS ED.MADRID", "PAIS, EL MADRID"],
    "El Mundo · Madrid": ["EL MUNDO DEL S. VEINTIUNO ED.MADRID", "MUNDO, EL MADRID"],
    "ABC · Madrid": ["ABC ED.MADRID", "ABC MADRID"],
    "La Razón · Madrid": ["LA RAZON ED.MADRID", "RAZON, LA MADRID"],
    "20 Minutos · Madrid": ["20 MINUTOS ED.MADRID", "20 MINUTOS MADRID"],
    "A Voces de Carabanchel": ["A VOCES DE CARABANCHEL", "A VOCES CARABANCHEL"],
    "Chamberí 30 Días": ["CHAMBERI30 DIAS", "CHAMBERI 30 DIAS"],
    "El Informativo de Moratalaz": ["EL INFORMATIVO DE MORATALAZ", "INFORMATIVO DE MORATALAZ , EL", "INFORMATIVO DE MORATALAZ"],
    "La Quincena de Vallecas": ["LA QUINCENA DE VALLECAS", "QUINCENA DE VALLECAS, LA"],
  },
};

export const normalize = (name: string) => name.trim().toUpperCase().normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "").replace(/\.$/, "").replace(/\s+/g, " ");

type Entry = typeof books[number]["entries"][number] & { year: number };

function indexChannel(channel: Channel) {
  const names = new Map(Object.entries(aliases[channel]).flatMap(([name, labels]) =>
    labels.map(label => [normalize(label), name] as const)));
  const totals = new Map<number, number>();
  const supports = new Map<string, Entry[]>();
  for (const { year, entries } of books) {
    let total = 0;
    for (const entry of entries) {
      if (entry.channel !== channel) continue;
      total += entry.cents;
      const key = normalize(entry.label);
      const name = names.get(key) ?? key;
      const rows = supports.get(name) ?? [];
      rows.push({ ...entry, year });
      supports.set(name, rows);
    }
    totals.set(year, total);
  }
  return { totals, supports };
}

const index = new Map(channels.map(channel => [channel, indexChannel(channel)]));

export function compare(channel: Channel, exclude2020 = false) {
  const { totals, supports } = index.get(channel)!;
  function period(years: number[]) {
    const total = years.reduce((sum, year) => sum + totals.get(year)!, 0);
    function measure(entries: Entry[]) {
      const rows = entries.filter(row => years.includes(row.year));
      if (!rows.length) return null;
      const cents = rows.reduce((sum, row) => sum + row.cents, 0);
      return { cents, share: 100 * cents / total, years: new Set(rows.map(row => row.year)).size };
    }
    return { years, total, measure };
  }
  const first = period(before);
  const last = period(exclude2020 ? later : after);
  const rows = Array.from(supports, ([name, entries]) => {
    const start = first.measure(entries);
    const end = last.measure(entries);
    const change = start?.years === 2 && end?.years === 2 ? end.share - start.share : null;
    return { name, entries, start, end, change };
  }).filter(row => row.start || row.end);
  return { first, last, rows };
}

export type Support = ReturnType<typeof compare>["rows"][number];

export const filters = {
  todos: "Todos los soportes",
  sube: "Ganan cuota",
  baja: "Pierden cuota",
  sale: "Sin registro después",
  entra: "Sin registro antes",
};

export function selectRows(rows: Support[], query: string, filter: keyof typeof filters) {
  const needle = normalize(query);
  return rows.filter(({ name, entries, start, end, change }) => {
    if (!normalize(name).includes(needle) && !entries.some(e => normalize(e.label).includes(needle))) return false;
    switch (filter) {
      case "sube": return change !== null && change > 0;
      case "baja": return change !== null && change < 0;
      case "sale": return !end;
      case "entra": return !start;
      default: return true;
    }
  }).sort((a, b) => {
    // Rank comparable shares first, then gaps by the largest recorded amount.
    const score = (row: Support) => row.change === null ? -1 : Math.abs(row.change);
    const amount = (row: Support) => Math.max(row.start?.cents ?? 0, row.end?.cents ?? 0);
    return score(b) - score(a) || amount(b) - amount(a) || a.name.localeCompare(b.name, "es");
  });
}
