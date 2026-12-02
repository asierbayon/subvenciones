export const grantPatternExplanation = (count: number, rule: string) =>
  `${count} concesiones de una misma convocatoria forman un patrón de ${rule === "suma" ? "suma" : "importes"} en la banda de referencia. No se ha comprobado el régimen jurídico, la acumulación aplicable ni la elegibilidad de estas ayudas; este patrón no acredita fraccionamiento.`;

export const politicalNameExplanation = (adminDesde: string, adminHasta: string) =>
  `La coincidencia se basa en el nombre y puede corresponder a un homónimo. ${adminDesde || adminHasta ? "Las fechas societarias son eventos publicados, no prueban por sí solos una permanencia ininterrumpida." : "No constan fechas societarias, por lo que no se ha demostrado el solapamiento."} La titularidad pública o privada de la empresa no está verificada.`;

export const verifiedExit = (supuesto: string) => supuesto === "fecha_publicada";

export const transitionExplanation = (supuesto: string) => verifiedExit(supuesto)
  ? "La fecha de cese procede de la fuente publicada; la coincidencia por nombre puede corresponder a un homónimo y requiere comprobación."
  : "La fecha usada es una hipótesis de calendario o una baja parcial, no acredita un cese del cargo público. La coincidencia por nombre puede corresponder a un homónimo y requiere comprobación.";
