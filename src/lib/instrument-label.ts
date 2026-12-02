import { fold } from "@/lib/utils";

export type InstrumentLabel = {
  short: string;
  official: string;
};

type InstrumentRule = {
  key: string;
  short: string;
  official: string;
};

// Official BDNS catalog (manual de convocatorias, IGAE) plus the slugs this app stores.
// Longer keys are listed first so "subvención y entrega…" does not collapse into "entrega dineraria".
const RULES: InstrumentRule[] = [
  {
    key: "SUBVENCION Y ENTREGA DINERARIA SIN CONTRAPRESTACION",
    short: "Subvención",
    official: "Subvención y entrega dineraria sin contraprestación",
  },
  {
    key: "ENTREGAS DINERARIAS SIN CONTRAPRESTACION",
    short: "Entrega dineraria",
    official: "Entrega dineraria sin contraprestación",
  },
  {
    key: "ENTREGA DINERARIA SIN CONTRAPRESTACION",
    short: "Entrega dineraria",
    official: "Entrega dineraria sin contraprestación",
  },
  {
    key: "APORTACIONES DE FINANCIACION EN RIESGO",
    short: "Financiación en riesgo",
    official: "Aportación de financiación en riesgo",
  },
  {
    key: "APORTACIONES DE FINANCIACION DE RIESGO",
    short: "Financiación en riesgo",
    official: "Aportación de financiación en riesgo",
  },
  {
    key: "APORTACION DE FINANCIACION EN RIESGO",
    short: "Financiación en riesgo",
    official: "Aportación de financiación en riesgo",
  },
  {
    key: "APORTACION DE FINANCIACION DE RIESGO",
    short: "Financiación en riesgo",
    official: "Aportación de financiación en riesgo",
  },
  {
    key: "BENEFICIOS EN LAS COTIZACIONES A LA SEGURIDAD SOCIAL",
    short: "Cotizaciones sociales",
    official: "Beneficios en las cotizaciones a la Seguridad Social",
  },
  {
    key: "BENEFICIO EN LAS COTIZACIONES A LA SEGURIDAD SOCIAL",
    short: "Cotizaciones sociales",
    official: "Beneficios en las cotizaciones a la Seguridad Social",
  },
  {
    key: "OTROS INSTRUMENTOS DE AYUDAS",
    short: "Otros",
    official: "Otros instrumentos de ayudas",
  },
  {
    key: "OTROS INSTRUMENTOS DE AYUDA",
    short: "Otros",
    official: "Otros instrumentos de ayuda",
  },
  {
    key: "ANTICIPOS REEMBOLSABLES",
    short: "Anticipo reembolsable",
    official: "Anticipo reembolsable",
  },
  {
    key: "ANTICIPO REEMBOLSABLE",
    short: "Anticipo reembolsable",
    official: "Anticipo reembolsable",
  },
  {
    key: "VENTAJAS FISCALES",
    short: "Ventaja fiscal",
    official: "Ventaja fiscal",
  },
  {
    key: "VENTAJA FISCAL",
    short: "Ventaja fiscal",
    official: "Ventaja fiscal",
  },
  {
    key: "BENEFICIOS FISCALES",
    short: "Ventaja fiscal",
    official: "Ventaja fiscal",
  },
  {
    key: "BENEFICIO FISCAL",
    short: "Ventaja fiscal",
    official: "Ventaja fiscal",
  },
  {
    key: "OTROS INSTRUMENTOS",
    short: "Otros",
    official: "Otros instrumentos",
  },
  {
    key: "SUBVENCION DINERARIA",
    short: "Subvención",
    official: "Subvención y entrega dineraria sin contraprestación",
  },
  {
    key: "SUBVENCIONES",
    short: "Subvención",
    official: "Subvención",
  },
  {
    key: "SUBVENCION",
    short: "Subvención",
    official: "Subvención",
  },
  {
    key: "PRESTAMOS",
    short: "Préstamo",
    official: "Préstamo",
  },
  {
    key: "PRESTAMO",
    short: "Préstamo",
    official: "Préstamo",
  },
  {
    key: "GARANTIAS",
    short: "Garantía",
    official: "Garantía",
  },
  {
    key: "GARANTIA",
    short: "Garantía",
    official: "Garantía",
  },
  {
    key: "AVALES",
    short: "Garantía",
    official: "Garantía",
  },
  {
    key: "AVAL",
    short: "Garantía",
    official: "Garantía",
  },
  {
    key: "VENTAJA",
    short: "Ventaja fiscal",
    official: "Ventaja fiscal",
  },
  {
    key: "OTROS",
    short: "Otros",
    official: "Otros",
  },
  {
    key: "SIN INSTRUMENTO",
    short: "Sin instrumento",
    official: "Sin instrumento",
  },
];

const ORDERED_RULES = [...RULES].sort((left, right) => right.key.length - left.key.length);

const SHORT_WORD_LIMIT = 3;
const SHORT_LENGTH_LIMIT = 28;

const cleanInstrument = (value: string | null | undefined) => {
  if (!value) {
    return "";
  }
  return value.replace(/\s+/g, " ").trim().replace(/[.]+$/g, "");
};

const matchesRule = (folded: string, key: string) => {
  if (folded === key) {
    return true;
  }
  return folded.startsWith(`${key} `);
};

const condenseUnknown = (text: string) => {
  const words = text.split(" ");
  if (words.length <= SHORT_WORD_LIMIT && text.length <= SHORT_LENGTH_LIMIT) {
    return text;
  }
  const twoWords = words.slice(0, 2).join(" ");
  if (words.length > 2 && twoWords.length <= SHORT_LENGTH_LIMIT) {
    return twoWords;
  }
  const threeWords = words.slice(0, SHORT_WORD_LIMIT).join(" ");
  if (threeWords.length <= 32) {
    return threeWords;
  }
  return words[0] ?? text;
};

export const formatInstrumentLabel = (value: string | null | undefined): InstrumentLabel => {
  const cleaned = cleanInstrument(value);
  if (!cleaned) {
    return { short: "Sin instrumento", official: "Sin instrumento" };
  }

  const folded = fold(cleaned);
  const rule = ORDERED_RULES.find((item) => matchesRule(folded, item.key));
  if (rule) {
    return { short: rule.short, official: rule.official };
  }

  return { short: condenseUnknown(cleaned), official: cleaned };
};

export const shortInstrumentLabel = (value: string | null | undefined) =>
  formatInstrumentLabel(value).short;
