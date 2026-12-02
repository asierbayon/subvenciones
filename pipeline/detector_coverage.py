#!/usr/bin/env python3
"""Publish explicit detector run/availability states for the current local index."""
from __future__ import annotations
import argparse
import sqlite3
from pathlib import Path


def publish(db: sqlite3.Connection) -> None:
    tables = {row[0] for row in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
    meta = dict(db.execute('SELECT key,value FROM meta'))
    placsp = dict(db.execute('SELECT key,value FROM placsp_meta')) if 'placsp_meta' in tables else {}
    def evaluated(name: str, table: str, valid: bool, eligible: str | None, detail: str) -> tuple:
        if not valid or table not in tables or eligible is None or not eligible.isdigit():
            return (name,'unavailable',None,None,detail)
        count = db.execute(f'SELECT COUNT(*) FROM {table}').fetchone()[0]
        eligible_count = int(eligible)
        status = 'evaluated_no_eligible' if eligible_count == 0 else 'evaluated' if count else 'evaluated_no_candidates'
        return (name,status,count,eligible_count,detail)
    generation = meta.get('detector_generation','')
    current = bool(generation) and meta.get('detectors_stale') == '0'
    registry_status=meta.get('registry_extinction_run_status','')
    bounded=registry_status in ('evaluated_bounded','bounded_partial')
    scope=db.execute('SELECT MAX(rowid) FROM borme_recovery_scope').fetchone()[0] if 'borme_recovery_scope' in tables else None
    scope_current=not bounded or (scope is not None and str(scope)==meta.get('registry_extinction_recovery_scope'))
    registry_valid=current and meta.get('registry_extinction_lead_detector_generation') == generation and registry_status in ('evaluated','evaluated_bounded','bounded_partial') and scope_current
    registry_detail = ('Revisión limitada a los documentos seleccionados; el NIF co-mencionado, su papel y la sucesión requieren comprobación.' if bounded else
      'El NIF aparece en el mismo anuncio; su papel, sucesión y elegibilidad requieren comprobación.' if registry_status == 'evaluated' else
      'Los actos originales no están disponibles para esta evaluación.')
    if bounded and scope is not None:
        info=db.execute('SELECT documents,selected FROM borme_recovery_scope WHERE rowid=?',(scope,)).fetchone()
        if info:
            failures=db.execute("SELECT COUNT(DISTINCT cve) FROM borme_recovery_scope_doc WHERE scope_id=? AND outcome IN ('pending','failed')",(scope,)).fetchone()[0]
            registry_detail = f'Documentos seleccionados: {info[1]} de {info[0]}; pendientes o fallidos: {failures}. ' + registry_detail
    registry_row=evaluated('registry_extinction','registry_extinction_lead',registry_valid,meta.get('registry_extinction_eligible_acts'),registry_detail)
    if registry_valid and registry_status=='bounded_partial': registry_row=(registry_row[0],'bounded_partial',*registry_row[2:])
    sanction_marker=db.execute("SELECT COALESCE(MAX(id),0) FROM official_attempt WHERE kind='sanctions' AND status='ok'").fetchone()[0] if 'official_attempt' in tables else 0
    rows = [
        evaluated('procurement_legacy_title','procurement_legacy_lead',bool(placsp.get('generado')) and placsp.get('generado') == placsp.get('procurement_legacy_lead_source_generation') and placsp.get('procurement_legacy_lead_version') == 'title-dir3-90d-v2',placsp.get('procurement_legacy_eligible_entries'),'Títulos normalizados y fechas de expedientes retenidos; requiere comprobar fuentes.'),
        evaluated('procurement_cpv','procurement_pattern',placsp.get('parser_identity_version') == 'lot-v2' and bool(placsp.get('generado')) and placsp.get('generado') == placsp.get('procurement_pattern_source_generation') and placsp.get('procurement_pattern_version') == 'minor-cpv-90d-v1',placsp.get('procurement_pattern_eligible_entries'),'Solo captura nueva con CPV de proyecto y adjudicación sin IVA documentados.'),
        registry_row,
        evaluated('single_bidder_peers','single_bidder_pattern',bool(placsp.get('generado')) and placsp.get('generado')==placsp.get('single_bidder_source_generation') and bool(placsp.get('single_bidder_revision')),placsp.get('single_bidder_eligible_comparisons'),'Solo licitaciones abiertas comparables retenidas: tipo, CPV de proyecto, procedimiento y año iguales; no incluye todos los anuncios PLACSP.'),
        evaluated('sanctions_applicability','sanction_overlap',current and meta.get('sanction_overlap_generation')==generation and meta.get('sanction_overlap_status')=='evaluated' and str(sanction_marker)==meta.get('sanction_overlap_source_marker'),meta.get('sanction_overlap_eligible_intervals'),'Solapamientos de fecha en las páginas oficiales capturadas; la aplicabilidad y el alcance jurídico deben comprobarse.'),
        evaluated('programme_share_change','programme_share',current and meta.get('programme_share_generation')==generation and bool(meta.get('programme_share_revision')),meta.get('programme_share_eligible_pairs'),'Destinatarios presentes en dos años completos consecutivos, dentro de la misma convocatoria; denominador observado de subvenciones históricas.'),
    ]
    db.execute('SAVEPOINT detector_coverage')
    try:
        db.execute('DROP TABLE IF EXISTS detector_coverage_next')
        db.execute('CREATE TABLE detector_coverage_next (detector TEXT PRIMARY KEY,status TEXT NOT NULL,candidates INTEGER,eligible INTEGER,detail TEXT NOT NULL,generation TEXT NOT NULL)')
        db.executemany('INSERT INTO detector_coverage_next VALUES (?,?,?,?,?,?)', [(*row,generation) for row in rows])
        db.execute('DROP TABLE IF EXISTS detector_coverage')
        db.execute('ALTER TABLE detector_coverage_next RENAME TO detector_coverage')
        db.execute('RELEASE detector_coverage')
    except Exception:
        db.execute('ROLLBACK TO detector_coverage')
        db.execute('RELEASE detector_coverage')
        raise


def main() -> None:
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--db',type=Path,required=True)
    args=parser.parse_args()
    if not args.db.is_file(): parser.error('Database file does not exist')
    with sqlite3.connect(args.db) as db: publish(db)


if __name__ == '__main__': main()
