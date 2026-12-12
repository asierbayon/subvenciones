import { createHash } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";

export type Finding = {
  slug: string;
  area: string;
  title: string;
  summary: string;
  context: string;
  followUp: string;
  explained?: boolean;
  sources: [string, string][];
  codes: string[];
  // A selection within large calls, when the comparison concerns individual awards.
  ids?: number[];
  digest: string;
};

const documentUrl = (id: number) =>
  `https://www.infosubvenciones.es/bdnstrans/api/convocatorias/documentos?idDocumento=${id}`;

export const findings: Finding[] = [
  {
    slug: "avila",
    area: "Ávila · Deporte",
    title: "45 ayuntamientos en una convocatoria para asociaciones deportivas",
    summary: "Los mismos 45 ayuntamientos figuran en dos listas. Para cada uno coinciden el NIF, la fecha y el importe al céntimo. Cada lista suma 60.391,20 €.",
    context: "La Diputación convocó ayudas para equipamiento municipal y otras para 30 entidades deportivas sin ánimo de lucro. El acta de la Junta de Gobierno recoge 60.391,20 € para equipamiento. En la convocatoria deportiva, 42 de los 45 importes registrados superan los 775 € de la ayuda máxima publicada.",
    followUp: "¿Se vinculó la lista de equipamiento a ambas convocatorias? Hace falta cotejar la resolución de las asociaciones antes de sumar los dos listados.",
    sources: [
      ["Bases deportivas · pág. 8", "https://www.diputacionavila.es/bops/2023/29-06-2023/29-06-2023_155623.pdf#page=2"],
      ["Acta de la Diputación · B.10", "https://www.diputacionavila.es/docus/la-diputacion/actas-y-acuerdos/juntas-de-gobierno/actas-de-juntas/2024/junta-de-gobierno-2024-01_08-01-2024.pdf#page=6"],
    ],
    codes: ["681012", "704716"],
    digest: "4e22d4d050d84f6f89a3df392f42f4406f9f0b2c87bac98baca5a52f821eeed6",
  },
  {
    slug: "palencia",
    area: "Palencia · Acción social",
    title: "24 ayudas sociales en la ficha de una asociación de matemáticas",
    summary: "La ficha recoge 999,99 € para la asociación Miguel de Guzmán y otras 24 concesiones por 808.876,24 € a doce entidades locales.",
    context: "Esas 24 entradas coinciden por NIF, fecha e importe con todas las del acuerdo de personal técnico de acción social. Los identificadores son distintos. La resolución de la asociación destina 1.000 € a un congreso de matemáticas.",
    followUp: "¿A qué expediente pertenece cada registro? Conviene comprobar si la Diputación corrigió la convocatoria de referencia al dar de alta el acuerdo marco en 2024.",
    sources: [
      ["Resolución de la asociación", documentUrl(774445)],
      ["Adenda del acuerdo marco", documentUrl(1092912)],
    ],
    codes: ["644125", "771020"],
    digest: "6544701bf9f92c49907f1de835aec90c5d2f869075ea2944c214f9fe8b909f3e",
  },
  {
    slug: "isterria",
    area: "Navarra · Educación",
    title: "30.000 € en el convenio y 110.000 € en la concesión",
    summary: "El texto para el centro Isterria menciona 30.000 € y el año 2025. El registro vinculado al mismo NIF figura por 110.000 € el 27 de octubre de 2026.",
    context: "El presupuesto de la ficha también es de 30.000 €. El documento adjunto a la convocatoria mezcla referencias a 2025 y 2026. Su apartado tercero identifica al centro con el NIF que aparece en la concesión.",
    followUp: "¿Hay una modificación posterior o se ha vinculado otro ejercicio? La resolución definitiva de 2026 permitiría aclarar la diferencia.",
    sources: [["Texto de la orden foral · págs. 1 y 2", documentUrl(1550896)]],
    codes: ["870868"],
    digest: "18931e2e1a7a3c4e22485b881f5077a12fae41d1829cd23b80fd8ee86c543b52",
  },
  {
    slug: "autoconsumo",
    area: "Asturias y Castilla y León · Energía",
    title: "Dos ayudas de 31.818,15 € en días consecutivos",
    summary: "Maderas Bodelon figura en dos convocatorias autonómicas de autoconsumo. Castilla y León registró como fecha de concesión el 11 de septiembre de 2024 y Asturias el día 12.",
    context: "Coinciden el NIF y el importe al céntimo. Las dos convocatorias remiten al mismo real decreto. Dos instalaciones distintas con características similares podrían explicar la coincidencia.",
    followUp: "¿Dónde se ejecutó cada proyecto? Para saber si cubren gastos distintos hay que comparar las ubicaciones, las potencias y las facturas justificativas.",
    sources: [["Bases comunes en el BOE", "https://www.boe.es/buscar/doc.php?id=BOE-A-2021-10824"]],
    codes: ["772089", "596148"],
    ids: [110755131, 117616152],
    digest: "76b84f5b9a312790d0102f9be59d0ca3ecb5974dd9198e908e5ed75cca9b9162",
  },
  {
    slug: "industria",
    area: "Navarra · Industria",
    title: "Las mismas diez empresas y un céntimo de diferencia",
    summary: "Dos fichas de ayudas a la inversión industrial de 2023 suman 1.024.311,78 € y 1.024.311,77 € respectivamente. Coinciden los diez NIF y, en ocho casos, también la fecha y el importe.",
    context: "Para Valco Melton figuran 57.513,74 € y 57.513,73 €. Para Xantelmar se repiten los 55.984,97 € pero cambia la fecha del 22 de agosto de 2023 al 18 de diciembre de 2024. Las dos fichas remiten al mismo trámite del Gobierno de Navarra.",
    followUp: "¿Son versiones de una misma relación de ayudas? Antes de sumar ambas listas hay que contrastar las resoluciones y sus posibles modificaciones.",
    sources: [["Trámite del Gobierno de Navarra", "https://www.navarra.es/es/tramites/on/-/line/ayudas-a-la-inversion-en-grandes-empresas-industriales-2023"]],
    codes: ["668780", "745878"],
    digest: "acf0573f4141b3f01ceaa772ff53dab1625b2ec5dd692a6704ff3ddae624052b",
  },
  {
    slug: "deportes",
    area: "Consejo Superior de Deportes · Fechas",
    title: "Cuatro ayudas de 2023 con convocatorias registradas en 2026",
    summary: "Las cuatro concesiones suman 4.275.000 € y llevan fecha del 28 o 29 de diciembre de 2023. La BDNS recibió las cuatro convocatorias el 4 de noviembre de 2026.",
    context: "Entre la concesión y la recepción de la convocatoria pasaron 1.041 o 1.042 días. Los reales decretos ya aparecían en el BOE en diciembre de 2023. La fecha de recepción en la BDNS no indica cuándo se hizo pública la ayuda por primera vez.",
    followUp: "¿Se incorporaron en una carga retrospectiva? El historial de altas y rectificaciones del Consejo permitiría reconstruir la secuencia.",
    sources: [
      ["BOE · Comité Olímpico Español", "https://www.boe.es/buscar/doc.php?id=BOE-A-2023-25883"],
      ["BOE · Unipublic", "https://www.boe.es/diario_boe/txt.php?id=BOE-A-2023-26455"],
      ["BOE · Circuits y Club de Polo", "https://www.boe.es/buscar/doc.php?id=BOE-A-2023-26456"],
    ],
    codes: ["939733", "939749", "939826", "939832"],
    digest: "61fc6df3ddef605a925e98f40e2077e218ab6a372c641f5c3873dec2b41b6a49",
  },
  {
    slug: "guadalajara",
    area: "Guadalajara · Convenios",
    title: "El título menciona a ADEMGU y el convenio a NIPACE",
    summary: "El título de la convocatoria cita un primer 50 % de 2.500 € para ADEMGU. La concesión del archivo histórico recoge 40.000 € para la Fundación NIPACE.",
    context: "El convenio adjunto identifica a NIPACE y fija la aportación en 40.000 € para adquirir un equipo de rehabilitación. La partida 231 78001 también coincide con el registro de 2019.",
    followUp: "El convenio respalda la cuantía y la entidad de la concesión. La discrepancia parece estar en el título de la ficha.",
    explained: true,
    sources: [["Convenio de 2019 · pág. 3", documentUrl(320599)]],
    codes: ["463422"],
    digest: "a51399f17f013dee994db767bae7a03fe7613849f8b211d34c7d2fb51d66d742",
  },
  {
    slug: "cordoba",
    area: "Córdoba · Cofinanciación",
    title: "Dos importes idénticos para una misma ampliación",
    summary: "El Ayuntamiento de Córdoba y el Instituto Provincial de Bienestar Social concedieron 64.137,66 € cada uno para ampliar el centro residencial ADEMAS.",
    context: "El convenio municipal desglosa ambas aportaciones. El presupuesto incluido en el acuerdo provincial también atribuye el 50 % a cada administración.",
    followUp: "Los documentos explican la coincidencia. Las dos aportaciones forman parte de un presupuesto conjunto de 128.275,32 €.",
    explained: true,
    sources: [
      ["Convenio municipal · pág. 5", documentUrl(1323835)],
      ["Acuerdo provincial · pág. 22", documentUrl(1344944)],
    ],
    codes: ["857727", "865391"],
    digest: "080329c65e44b9d420c75e67114dacb60d22fca8d93c0a69372a93231c645a8c",
  },
];

export type Evidence = {
  id: number;
  code: string;
  title: string;
  registered: string;
  date: string;
  nif: string;
  name: string;
  cents: number;
  authority: string;
  department: string;
};

// Use indexed call/award lookups. Filtering the view by its computed codigo_bdns
// would scan the entire archive. Keep amounts in cents for exact comparisons.
export function readEvidence(db: DatabaseSync, finding: Finding) {
  const keys = finding.ids ?? finding.codes;
  const slots = keys.map(() => "?").join(",");
  const condition = finding.ids ? `g.id IN (${slots})`
    : `g.id_convocatoria IN (SELECT id FROM convocatoria WHERE codigo_bdns IN (${slots}))`;
  return db.prepare(`
    SELECT g.id, g.codigo_bdns AS code, g.titulo AS title, v.fecha AS registered,
           g.fecha AS date, g.nif, g.beneficiario_nombre AS name,
           CAST(round(g.importe * 100) AS INTEGER) AS cents,
           g.organismo AS authority, g.organo AS department
    FROM concesiones g JOIN convocatoria v ON v.id = g.id_convocatoria
    WHERE ${condition} AND g.instrumento_slug = 'subvencion'
    ORDER BY g.id
  `).all(...keys) as Evidence[];
}

// Suppress a story if a refresh changes any of the records behind its text.
export function evidenceDigest(rows: Evidence[]) {
  return createHash("sha256").update(JSON.stringify(rows)).digest("hex");
}

export function reviewedFindings(db: DatabaseSync, code?: string) {
  return findings.flatMap(finding => {
    if (code && !finding.codes.includes(code)) return [];
    const rows = readEvidence(db, finding);
    return rows.length && evidenceDigest(rows) === finding.digest ? [{ ...finding, rows }] : [];
  });
}
