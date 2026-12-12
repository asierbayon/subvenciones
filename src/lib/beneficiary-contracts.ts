// Alert rows do not carry entrada_id. Match the award fields copied by the
// pipeline, since different sources and contracting bodies reuse file numbers.
// Rank multiple grant matches once per award, before counting or limiting.
export const beneficiaryContracts = `
  WITH matched AS MATERIALIZED (
    SELECT c.rowid AS contract_id, c.fecha, (
      SELECT a.id FROM alert_contrato a
      WHERE a.nif = c.nif AND a.fecha_contrato = c.fecha
        AND a.fuente = c.fuente AND a.expediente = c.expediente AND a.lote = c.lote
        AND a.url = c.url AND a.titulo_contrato = c.titulo
        AND a.organo_contrato = COALESCE(NULLIF(c.organo, ''), 'Órgano no indicado')
        AND a.importe_contrato IS c.importe AND a.nivel != 'menor_umbral'
      ORDER BY CASE a.nivel WHEN 'mismo_organo' THEN 1 WHEN 'organo_superior' THEN 2 ELSE 3 END,
               a.dias, a.id
      LIMIT 1
    ) AS alert_id
    FROM placsp_contrato c WHERE c.nif = ?
  ), sample AS (
    SELECT *, COUNT(*) OVER () AS total, COUNT(alert_id) OVER () AS linked
    FROM matched
    ORDER BY alert_id IS NOT NULL DESC, fecha DESC, contract_id
    LIMIT 12
  )
  SELECT c.*, s.contract_id, s.alert_id, s.total, s.linked
  FROM sample s JOIN placsp_contrato c ON c.rowid = s.contract_id
  ORDER BY s.alert_id IS NOT NULL DESC, s.fecha DESC, s.contract_id`;
