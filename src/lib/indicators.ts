export const indicators = {
  concentracion: {
    question: "¿Dónde se reparte el dinero entre pocos?",
    label: "Reparto y beneficiarios que repiten",
  },
  calendario: {
    question: "¿Cuándo cambia el reparto de ayudas?",
    label: "Cambios en el calendario y los beneficiarios",
  },
  directa: {
    question: "¿Dónde se menciona la concesión directa?",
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
    question: "¿Quién recibe varios contratos o un contrato y una ayuda?",
    label: "Ayudas y contratos públicos",
  },
  sociedades: {
    question: "¿Qué ayudas reciben empresas nuevas o con poco capital?",
    label: "Edad y capital de las empresas",
  },
  registro: {
    question: "¿Qué empresas comparten administrador o dirección?",
    label: "Datos compartidos entre empresas",
  },
  vinculos: {
    question: "¿Qué nombres coinciden entre la empresa y quien da la ayuda?",
    label: "Nombres en la empresa y el organismo",
  },
  "puertas-giratorias": {
    question: "¿Hay nombramientos en empresas durante o después de un cargo público?",
    label: "Fechas de cargos y nombramientos",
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
