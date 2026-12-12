// Programme records use the local primary key. A detail URL accepts a
// public BDNS code and cannot disambiguate multiple calls with that code.
export const programmeEvidenceSql = `
  SELECT DISTINCT s.*, cv.codigo_bdns,
    (SELECT COUNT(*) FROM convocatoria other WHERE other.codigo_bdns = cv.codigo_bdns) AS code_count
  FROM case_evidence e
  JOIN programme_share_item i ON i.grant_id = e.concesion_id
  JOIN programme_share s ON s.key = i.pattern_key
  LEFT JOIN convocatoria cv ON cv.id = s.call_id
  WHERE e.case_key = ? AND e.detector = 'programme_share'
  ORDER BY s.key`;
