export const indicators = {
  concentracion: {
    question: "¿Cuánto recibe el mayor beneficiario de cada organismo?",
    label: "Reparto y beneficiarios que repiten",
  },
  calendario: {
    question: "¿Cuándo aumentan las ayudas o cambian los beneficiarios?",
    label: "Cambios en el calendario y los beneficiarios",
  },
  directa: {
    question: "¿Qué convocatorias mencionan ayudas directas o nominativas?",
    label: "Ayudas directas o nominativas",
  },
  fraccionamiento: {
    question: "¿Qué ayudas se acercan a 200.000 €?",
    label: "Ayudas de una misma convocatoria",
  },
  estadistica: {
    question: "¿Qué importes se salen de lo habitual?",
    label: "Importes fuera de lo habitual",
  },
  contratos: {
    question: "¿Quién acumula contratos menores o recibe también ayudas?",
    label: "Ayudas y contratos públicos",
  },
  sociedades: {
    question: "¿Qué ayudas reciben empresas nuevas o con poco capital?",
    label: "Edad y capital de las empresas",
  },
  registro: {
    question: "¿Qué datos comparten las empresas que reciben ayudas?",
    label: "Datos compartidos entre empresas",
  },
  vinculos: {
    question: "¿Qué nombres coinciden en la empresa y el organismo?",
    label: "Nombres en la empresa y el organismo",
  },
  "puertas-giratorias": {
    question: "¿Qué nombres de cargos públicos aparecen en nombramientos de empresas?",
    label: "Puertas giratorias",
  },
};

export type Indicator = keyof typeof indicators;

// The detector groups all spelling variants by organismo_norm. Prefix searches
// would also include other bodies whose names happen to start the same way.
export const indicatorGrantHref = (
  row: { organismo: string; anio?: number; fechaInicio?: string; fechaFin?: string },
  minimum?: string,
  statisticalSample = false,
) => {
  const params = new URLSearchParams({ organismoNormalizado: row.organismo, instrumento: "subvencion" });
  if (statisticalSample) params.set("muestraEstadistica", "1");
  if (minimum) params.set("min", minimum);
  if (row.fechaInicio && row.fechaFin) {
    params.set("desde", row.fechaInicio);
    params.set("hasta", row.fechaFin);
  } else if (row.anio) {
    params.set("desde", `${row.anio}-01-01`);
    params.set("hasta", `${row.anio}-12-31`);
  }
  return `/concesiones?${params}`;
};
