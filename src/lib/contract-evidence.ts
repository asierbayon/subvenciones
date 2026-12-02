// The pipeline groups canonical cash grants by NIF and normalized granting body
// within 180 days of the contract. alert_contrato_item is only a sample.
export const contractEvidenceIds = (target: "grant" | "convocatoria") => `
  SELECT DISTINCT a.id
  FROM concesiones c
  JOIN alert_contrato a ON a.nif = c.nif
    AND a.organismo_norm = c.organismo_norm
    AND a.nivel != 'menor_umbral'
    AND c.fecha BETWEEN date(a.fecha_contrato, '-180 days') AND date(a.fecha_contrato, '+180 days')
  WHERE ${target === "grant" ? "c.id" : "c.id_convocatoria"} = ?
    AND c.instrumento_slug = 'subvencion'`;

export const minorContractAmounts = (total: number, count: number) => ({
  total,
  average: count > 0 ? total / count : null,
});
