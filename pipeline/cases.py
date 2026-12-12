#!/usr/bin/env python3
"""Materialize a review queue from attributable grant evidence in an offline index.

Cases are keyed by source grant ID, NIF, and exact indexed authority ID. Detector
families are context, not proof of independent corroboration. All references are
retained in case_evidence; the queue only renders a short sample. Atomic SQLite
publication keeps the prior projection if any source query fails.
"""
from __future__ import annotations

import argparse
import hashlib
import sqlite3
import time
from datetime import date
from pathlib import Path

try:
    from .official_sources import classify_id
except ImportError:
    from official_sources import classify_id

VERSION = 'authority-year-case-v3'

# Sources without a reliably attributable grant ID remain on detector pages.
# Registry networks require both alert and member ID when joining items.
SOURCES = {
    'importe': ('alert_fraccion', 'alert_fraccion_item', '''
        SELECT DISTINCT c.id, 'importe', 'alert_fraccion', a.id
        FROM alert_fraccion_item i CROSS JOIN alert_fraccion a ON a.id=i.alert_id
        CROSS JOIN concesion c ON c.id=i.concesion_id
        CROSS JOIN lut_persona p ON p.id=c.persona_id AND p.nif=a.nif
        WHERE p.nif != '' '''),
    'estadistica': ('alert_outlier', None, '''
        SELECT DISTINCT c.id, 'estadistica', 'alert_outlier', a.id
        FROM alert_outlier a CROSS JOIN concesion c ON c.id=a.concesion_id
        CROSS JOIN lut_persona p ON p.id=c.persona_id AND p.nif=a.nif
        WHERE p.nif != '' '''),
    'sociedad': ('alert_borme_sociedad', 'alert_borme_sociedad_item', '''
        SELECT DISTINCT c.id, 'registro', 'alert_borme_sociedad', a.id
        FROM alert_borme_sociedad_item i CROSS JOIN alert_borme_sociedad a ON a.id=i.alert_id
        CROSS JOIN concesion c ON c.id=i.concesion_id
        CROSS JOIN lut_persona p ON p.id=c.persona_id AND p.nif=a.nif
        WHERE p.nif != '' '''),
    'registro': ('alert_borme_vinculo_miembro', None, '''
        SELECT DISTINCT c.id, 'registro', 'alert_borme_vinculo', m.alert_id
        FROM alert_borme_vinculo_miembro m CROSS JOIN alert_borme_vinculo a ON a.id=m.alert_id
        CROSS JOIN concesion c INDEXED BY idx_con_beneficiario ON c.beneficiario_id=m.beneficiario_id
        CROSS JOIN lut_organismo o ON o.id=c.organismo_id AND o.organismo_norm=a.organismo_norm
        CROSS JOIN lut_instrumento i ON i.id=c.instrumento_id AND i.slug='subvencion'
        CROSS JOIN lut_persona p ON p.id=c.persona_id AND p.nif=m.nif
        WHERE m.nif != '' AND c.importe > 0 '''),
    'politica': ('alert_vinculo', 'alert_vinculo_item', '''
        SELECT DISTINCT c.id, 'registro', 'alert_vinculo', a.id
        FROM alert_vinculo_item i CROSS JOIN alert_vinculo a ON a.id=i.alert_id
        CROSS JOIN concesion c ON c.id=i.concesion_id
        CROSS JOIN lut_persona p ON p.id=c.persona_id AND p.nif=a.nif
        WHERE p.nif != '' '''),
    'trayectoria': ('alert_puerta', 'alert_puerta_item', '''
        SELECT DISTINCT c.id, 'registro', 'alert_puerta', a.id
        FROM alert_puerta_item i CROSS JOIN alert_puerta a ON a.id=i.alert_id
        CROSS JOIN concesion c ON c.id=CAST(i.ref AS INTEGER) AND CAST(c.id AS TEXT)=i.ref
          AND c.fecha BETWEEN a.mandato_desde AND a.mandato_hasta
        CROSS JOIN lut_persona p ON p.id=c.persona_id AND p.nif=a.nif
        CROSS JOIN lut_organismo o ON o.id=c.organismo_id AND o.organismo_norm=a.organismo_norm
        WHERE i.clase='ayuda' AND p.nif != '' AND (SELECT COUNT(*) FROM lut_organismo o2 WHERE o2.organismo_norm=o.organismo_norm)=1 '''),
    'recurrente': ('alert_recurrente', 'alert_recurrente_anio', '''
        SELECT DISTINCT c.id, 'recurrencia', 'alert_recurrente', a.id
        FROM alert_recurrente a CROSS JOIN alert_recurrente_anio y ON y.recurrente_id=a.id
        CROSS JOIN concesion c INDEXED BY idx_con_beneficiario ON c.beneficiario_id=a.beneficiario_id AND c.anio=y.anio
        CROSS JOIN lut_organismo o ON o.id=c.organismo_id AND o.organismo_norm=a.organismo_norm
        CROSS JOIN lut_instrumento i ON i.id=c.instrumento_id AND i.slug='subvencion'
        CROSS JOIN lut_persona p ON p.id=c.persona_id AND p.nif=a.nif
        LEFT JOIN concesion_alias ca ON ca.concesion_id=c.id
        WHERE a.nif != '' AND c.importe > 0
          AND substr(p.nif,1,1) NOT IN ('P','Q','S','R')
          AND upper(COALESCE(ca.nombre,p.nombre)) NOT LIKE '%UNIVERSIDAD%'
          AND upper(COALESCE(ca.nombre,p.nombre)) NOT LIKE '%UNIVERSITAT%' '''),
    'contrato': ('alert_contrato', None, '''
        SELECT DISTINCT c.id, 'contrato', 'alert_contrato', a.id
        FROM alert_contrato a CROSS JOIN lut_persona p ON p.nif=a.nif
        CROSS JOIN concesion c INDEXED BY idx_con_persona ON c.persona_id=p.id
          AND c.fecha BETWEEN date(a.fecha_contrato, '-180 days') AND date(a.fecha_contrato, '+180 days')
        CROSS JOIN lut_organismo o ON o.id=c.organismo_id AND o.organismo_norm=a.organismo_norm
        CROSS JOIN lut_instrumento i ON i.id=c.instrumento_id AND i.slug='subvencion'
        WHERE a.nivel != 'menor_umbral' AND a.nif != '' '''),
}


def table_exists(db: sqlite3.Connection, name: str) -> bool:
    return db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?", (name,)).fetchone() is not None


def case_key(kind: str, *parts: object) -> str:
    # Natural source identity only: no detector ID, DB-local ID or projection version.
    import json
    value = json.dumps([kind, *parts], ensure_ascii=False, separators=(',', ':'))
    return hashlib.sha256(value.encode()).hexdigest()


def materialize(db: sqlite3.Connection, progress: bool = False) -> int:
    policy = db.execute("SELECT value FROM meta WHERE key='source_record_policy'").fetchone()
    stale = db.execute("SELECT value FROM meta WHERE key='detectors_stale'").fetchone()
    generation = db.execute("SELECT value FROM meta WHERE key='detector_generation'").fetchone()
    if policy != ('distinct_id_v1',) or stale != ('0',) or not generation or not generation[0]:
        raise ValueError('Restore source IDs and record a current detector generation before materializing cases')
    db.create_function('faro_case_key', -1, case_key, deterministic=True)
    db.create_function('faro_corporate_id', 1, lambda value: int(classify_id(value)[1] == 'corporate'), deterministic=True)
    def valid_day(value: object) -> int:
        try:
            return int(isinstance(value, str) and len(value) == 10 and date.fromisoformat(value).isoformat() == value)
        except ValueError:
            return 0
    db.create_function('faro_valid_day', 1, valid_day, deterministic=True)
    db.execute('DROP TABLE IF EXISTS temp.case_source')
    db.execute('CREATE TEMP TABLE case_source (grant_id INTEGER NOT NULL, family TEXT NOT NULL, detector TEXT NOT NULL, detector_id INTEGER NOT NULL, PRIMARY KEY(grant_id,family,detector,detector_id)) WITHOUT ROWID')
    installed = []
    for label, (parent, child, query) in SOURCES.items():
        extra = ['alert_borme_vinculo'] if label == 'registro' else []
        if not all(table_exists(db, t) for t in [parent, *([child] if child else []), *extra]):
            continue
        started = time.monotonic()
        before = db.total_changes
        db.execute('INSERT OR IGNORE INTO case_source ' + query)
        if progress:
            print(f'Fuente {label}: {db.total_changes - before} referencias en {time.monotonic() - started:.1f} s', flush=True)
        installed.append(label)
    source_meta = dict(db.execute("SELECT key,value FROM meta WHERE key IN ('programme_share_generation','programme_share_revision','registry_extinction_lead_detector_generation','registry_extinction_lead_revision','registry_extinction_run_status','registry_extinction_recovery_scope','sanction_overlap_generation','sanction_overlap_revision','sanction_overlap_source_marker','sanction_overlap_status')"))
    programme_revision = ''
    if table_exists(db,'programme_share') and table_exists(db,'programme_share_item') and source_meta.get('programme_share_generation') == generation[0] and source_meta.get('programme_share_revision'):
        programme_revision = source_meta['programme_share_revision']
        db.execute("INSERT OR IGNORE INTO case_source SELECT i.grant_id,'estadistica','programme_share',0 FROM programme_share_item i JOIN programme_share s ON s.key=i.pattern_key")
        installed.append('programme_share')
    registry_revision = ''
    status = source_meta.get('registry_extinction_run_status','')
    scope_current = status not in ('evaluated_bounded','bounded_partial') or (table_exists(db,'borme_recovery_scope') and str(db.execute('SELECT MAX(rowid) FROM borme_recovery_scope').fetchone()[0]) == source_meta.get('registry_extinction_recovery_scope'))
    if table_exists(db,'registry_extinction_lead') and status in ('evaluated','evaluated_bounded','bounded_partial') and scope_current and source_meta.get('registry_extinction_lead_detector_generation') == generation[0] and source_meta.get('registry_extinction_lead_revision'):
        registry_revision = source_meta['registry_extinction_lead_revision']
        db.execute("INSERT OR IGNORE INTO case_source SELECT grant_id,'registro','registry_extinction_lead',0 FROM registry_extinction_lead")
        installed.append('registry_extinction_lead')
    sanction_revision = ''
    if table_exists(db,'sanction_overlap') and table_exists(db,'official_attempt') and source_meta.get('sanction_overlap_generation') == generation[0] and source_meta.get('sanction_overlap_status') == 'evaluated' and source_meta.get('sanction_overlap_revision'):
        marker=db.execute("SELECT COALESCE(MAX(id),0) FROM official_attempt WHERE kind='sanctions' AND status='ok'").fetchone()[0]
        if str(marker)==source_meta.get('sanction_overlap_source_marker'):
            sanction_revision=source_meta['sanction_overlap_revision']
            db.execute("INSERT OR IGNORE INTO case_source SELECT grant_id,'sanciones','sanction_overlap',0 FROM sanction_overlap")
            installed.append('sanction_overlap')
    if table_exists(db, 'case_verified_fact'):
        required = {'grant_id','nif','administracion','departamento','organo','kind','source_id','source_url','fecha','verified','amount_basis','identity_basis','issuer_dir3','contract_type','source_qualification','fecha_fin'}
        actual = {r[1] for r in db.execute('PRAGMA table_info(case_verified_fact)')}
        if not required.issubset(actual): raise ValueError('case_verified_fact schema is incomplete')
        db.execute("INSERT OR IGNORE INTO case_source SELECT DISTINCT grant_id,'fuente_verificada','case_verified_fact',0 FROM case_verified_fact WHERE verified=1")
    for name in ('case_record_next', 'case_evidence_next', 'case_grant_next', 'case_qualified_fact_next'):
        db.execute(f'DROP TABLE IF EXISTS {name}')
    db.execute('''CREATE TABLE case_record_next (
        key TEXT PRIMARY KEY, tipo TEXT NOT NULL, concesion_id INTEGER, beneficiario_id INTEGER,
        nif TEXT NOT NULL, nombre TEXT NOT NULL, organismo_id INTEGER, organismo TEXT NOT NULL,
        fecha TEXT NOT NULL, fecha_fin TEXT NOT NULL, importe REAL, n_concesiones INTEGER NOT NULL,
        familias TEXT NOT NULL, prioridad TEXT NOT NULL, calidad TEXT NOT NULL, razon TEXT NOT NULL)''')
    db.execute('''CREATE TABLE case_evidence_next (
        case_key TEXT NOT NULL, familia TEXT NOT NULL, detector TEXT NOT NULL,
        detector_id INTEGER NOT NULL, concesion_id INTEGER NOT NULL,
        PRIMARY KEY(case_key, familia, detector, detector_id, concesion_id)) WITHOUT ROWID''')
    db.execute('CREATE TABLE case_grant_next (case_key TEXT NOT NULL, concesion_id INTEGER NOT NULL, PRIMARY KEY(case_key,concesion_id)) WITHOUT ROWID')
    db.execute('DROP TABLE IF EXISTS temp.case_grant_stage')
    started = time.monotonic()
    db.execute('''CREATE TEMP TABLE case_grant_stage AS SELECT c.id,p.nif,
        c.beneficiario_id, COALESCE(bp.nombre,ca_nombre.nombre,p.nombre) AS beneficiario_nombre, c.organismo_id,o.organismo,
        o.administracion,o.departamento,o.organo, COALESCE(c.fecha,'') AS fecha,c.importe,
        faro_case_key('grant',p.nif,o.administracion,o.departamento,o.organo,
          CASE WHEN c.fecha IS NULL OR c.fecha='' OR (o.administracion='' AND o.departamento='' AND o.organo='')
               THEN 'unknown:' || c.id ELSE substr(c.fecha,1,4) END) AS case_key
        FROM (SELECT DISTINCT grant_id FROM case_source) selected
        CROSS JOIN concesion c ON c.id=selected.grant_id
        CROSS JOIN lut_persona p ON p.id=c.persona_id
        CROSS JOIN lut_organismo o ON o.id=c.organismo_id
        CROSS JOIN lut_tipo t ON t.id=c.tipo_id
        CROSS JOIN lut_instrumento i ON i.id=c.instrumento_id
        CROSS JOIN lut_ccaa ca ON ca.id=c.ccaa_id
        CROSS JOIN lut_sector s ON s.id=c.sector_id
        LEFT JOIN concesion_alias ca_nombre ON ca_nombre.concesion_id=c.id
        LEFT JOIN beneficiario b ON b.id=c.beneficiario_id
        LEFT JOIN lut_persona bp ON bp.id=b.persona_id
        WHERE faro_corporate_id(p.nif)=1''')
    db.execute('CREATE INDEX idx_case_grant_stage_id ON case_grant_stage(id)')
    if progress:
        print(f"Preparadas {db.execute('SELECT COUNT(*) FROM case_grant_stage').fetchone()[0]} concesiones únicas en {time.monotonic() - started:.1f} s", flush=True)
    db.execute('CREATE TABLE case_qualified_fact_next (case_key TEXT NOT NULL, grant_id INTEGER NOT NULL, kind TEXT NOT NULL, source_id TEXT NOT NULL, source_url TEXT NOT NULL, fecha TEXT NOT NULL, amount_basis TEXT NOT NULL, identity_basis TEXT NOT NULL, issuer_dir3 TEXT NOT NULL, contract_type TEXT NOT NULL, source_qualification TEXT NOT NULL, fecha_fin TEXT NOT NULL, PRIMARY KEY(case_key,grant_id,kind,source_id)) WITHOUT ROWID')
    # Optional audited source facts. A producer must verify exact NIF, exact
    # authority tuple, grant ID, source URL and dates before setting verified=1.
    # BDNS detectors and name-only registry matches cannot create these facts.
    if table_exists(db, 'case_verified_fact'):
        required = {'grant_id','nif','administracion','departamento','organo','kind','source_id','source_url','fecha','verified','amount_basis','identity_basis','issuer_dir3','contract_type','source_qualification','fecha_fin'}
        actual = {r[1] for r in db.execute('PRAGMA table_info(case_verified_fact)')}
        if not required.issubset(actual):
            raise ValueError('case_verified_fact schema is incomplete')
        db.execute('''INSERT OR IGNORE INTO case_qualified_fact_next
          SELECT g.case_key,g.id,f.kind,f.source_id,f.source_url,f.fecha,
            COALESCE(f.amount_basis,''),COALESCE(f.identity_basis,''),COALESCE(f.issuer_dir3,''),COALESCE(f.contract_type,''),COALESCE(f.source_qualification,''),COALESCE(f.fecha_fin,'')
          FROM case_grant_stage g JOIN case_verified_fact f ON f.grant_id=g.id
          WHERE f.verified=1 AND f.nif=g.nif AND f.administracion=g.administracion
            AND f.departamento=g.departamento AND f.organo=g.organo
            AND f.source_id!='' AND f.source_url LIKE 'https://%'
            AND faro_valid_day(g.fecha)=1 AND faro_valid_day(f.fecha)=1
            AND ((f.kind='registral_extinction' AND f.source_id LIKE 'BORME-%'
                   AND f.source_url LIKE 'https://www.boe.es/%' AND f.identity_basis='borme_published_nif'
                   AND f.fecha < g.fecha AND f.source_qualification='extincion_sin_sucesion_confirmada')
              OR (f.kind='sanction_ineligibility' AND f.source_id LIKE 'BDNS-SANCION-%'
                   AND f.source_url LIKE 'https://www.subvenciones.gob.es/%'
                   AND f.identity_basis='sanction_exact_nif' AND faro_valid_day(f.fecha_fin)=1 AND f.fecha <= g.fecha AND f.fecha_fin >= g.fecha
                   AND f.source_qualification='sancion_vigente_aplicable_confirmada')
              OR (f.kind='procurement_noncompetitive_award' AND f.source_id LIKE 'PLACSP-%'
                   AND f.identity_basis='dir3_official' AND f.issuer_dir3!='' AND f.contract_type IN ('1','2','3')
                   AND f.fecha BETWEEN date(g.fecha,'-180 days') AND date(g.fecha,'+180 days')
                   AND f.amount_basis='award_tax_exclusive_eur'))''')
        db.execute('DROP TABLE IF EXISTS temp.case_fact_strength')
        db.execute('''CREATE TEMP TABLE case_fact_strength AS SELECT case_key,grant_id,COUNT(DISTINCT kind) AS n,
          MAX(CASE WHEN kind IN ('registral_extinction','sanction_ineligibility') THEN 1 ELSE 0 END) AS contradiction
          FROM case_qualified_fact_next GROUP BY case_key,grant_id''')
    db.execute("DELETE FROM case_source WHERE detector='case_verified_fact' AND grant_id NOT IN (SELECT grant_id FROM case_qualified_fact_next)")
    db.execute("DELETE FROM case_grant_stage WHERE id NOT IN (SELECT grant_id FROM case_source)")
    db.execute('''INSERT INTO case_record_next
        SELECT case_key, 'grant', MIN(id), MAX(beneficiario_id), nif, MAX(beneficiario_nombre),
          MIN(organismo_id), MAX(organismo), MIN(fecha), MAX(fecha), SUM(importe), COUNT(*), '',
          'contexto', 'fuentes_por_comprobar',
          'Importes y fechas proceden de concesiones distintas. Los indicadores son contexto; no se ha comprobado corroboración independiente.'
        FROM case_grant_stage GROUP BY case_key,nif''')
    db.execute('INSERT INTO case_grant_next SELECT case_key,id FROM case_grant_stage')
    db.execute('''INSERT INTO case_evidence_next SELECT g.case_key,s.family,s.detector,s.detector_id,s.grant_id
        FROM case_source s JOIN case_grant_stage g ON g.id=s.grant_id''')
    # Standalone threshold clusters have no grant: retain them separately, with
    # the original contracting authority and multi-year dates, as unverified context.
    if table_exists(db, 'alert_contrato'):
        db.execute('''INSERT OR IGNORE INTO case_record_next
          SELECT faro_case_key('minor',nif,organo_contrato,fecha_concesion_min,fecha_contrato,umbral_codigo),
            'minor', NULL, beneficiario_id,nif,nombre,NULL,organo_contrato,
            fecha_concesion_min,fecha_contrato,importe_concesiones,0,'contrato',
            'contexto','tipo_y_base_no_verificados',
            'Agrupación histórica de contratos menores; el tipo de contrato y la base de los importes pueden no estar verificados.'
          FROM alert_contrato WHERE nivel='menor_umbral' AND faro_corporate_id(nif)=1''')
        db.execute('''INSERT OR IGNORE INTO case_evidence_next
          SELECT faro_case_key('minor',nif,organo_contrato,fecha_concesion_min,fecha_contrato,umbral_codigo),
            'contrato','alert_contrato',id,0 FROM alert_contrato WHERE nivel='menor_umbral' AND faro_corporate_id(nif)=1''')
    db.execute('DROP TABLE IF EXISTS case_procurement_lead_next')
    db.execute('CREATE TABLE case_procurement_lead_next (case_key TEXT PRIMARY KEY, lead_key TEXT NOT NULL)')
    db.execute('DROP TABLE IF EXISTS case_single_bidder_next')
    db.execute('CREATE TABLE case_single_bidder_next (case_key TEXT PRIMARY KEY, pattern_key TEXT NOT NULL)')
    db.execute('DROP TABLE IF EXISTS case_procurement_pattern_next')
    db.execute('CREATE TABLE case_procurement_pattern_next (case_key TEXT PRIMARY KEY, pattern_key TEXT NOT NULL)')
    lead_revision = ''
    if all(table_exists(db, name) for name in ('procurement_legacy_lead','procurement_legacy_lead_item','procurement_legacy_lead_window','procurement_legacy_lead_window_item','placsp_meta')):
        coverage = dict(db.execute("SELECT key,value FROM placsp_meta WHERE key IN ('generado','procurement_legacy_lead_source_generation','procurement_legacy_lead_version','procurement_legacy_lead_revision')"))
        if coverage.get('generado') and coverage.get('generado') == coverage.get('procurement_legacy_lead_source_generation') and coverage.get('procurement_legacy_lead_version') == 'title-dir3-90d-v2' and coverage.get('procurement_legacy_lead_revision'):
            lead_revision = coverage['procurement_legacy_lead_revision']
            installed.append('procurement_legacy_lead')
            db.execute('''INSERT INTO case_procurement_lead_next SELECT faro_case_key('procurement_lead',l.key),l.key FROM procurement_legacy_lead l WHERE faro_corporate_id(l.nif)=1''')
            db.execute('''INSERT INTO case_record_next SELECT m.case_key,'procurement_lead',NULL,b.id,l.nif,COALESCE(b.nombre,l.nif),NULL,'DIR3 '||l.dir3,l.desde,l.hasta,NULL,0,'contrato','contexto','tipo_y_base_no_verificados',
              'Ventanas de hasta 90 días con títulos normalizados coincidentes y expedientes distintos, agrupadas cuando comparten fuentes. Comprueba el objeto y los documentos originales; pueden faltar lotes y bases de importes.'
              FROM procurement_legacy_lead l JOIN case_procurement_lead_next m ON m.lead_key=l.key LEFT JOIN beneficiarios b ON b.nif=l.nif''')
            db.execute("INSERT INTO case_evidence_next SELECT case_key,'contrato','procurement_legacy_lead',0,0 FROM case_procurement_lead_next")
    bidder_revision = ''
    if table_exists(db,'single_bidder_pattern') and table_exists(db,'single_bidder_pattern_item') and table_exists(db,'placsp_meta'):
        coverage = dict(db.execute("SELECT key,value FROM placsp_meta WHERE key IN ('generado','single_bidder_source_generation','single_bidder_revision')"))
        if coverage.get('generado') and coverage.get('generado') == coverage.get('single_bidder_source_generation') and coverage.get('single_bidder_revision'):
            bidder_revision=coverage['single_bidder_revision']
            installed.append('single_bidder_pattern')
            db.execute("INSERT INTO case_single_bidder_next SELECT faro_case_key('single_bidder',key),key FROM single_bidder_pattern WHERE faro_corporate_id(nif)=1")
            db.execute('''INSERT INTO case_record_next SELECT m.case_key,'single_bidder',NULL,b.id,p.nif,COALESCE(b.nombre,p.nif),NULL,'DIR3 '||p.dir3,
              (SELECT MIN(i.fecha) FROM single_bidder_pattern_item i WHERE i.pattern_key=p.key AND i.rol='target'),(SELECT MAX(i.fecha) FROM single_bidder_pattern_item i WHERE i.pattern_key=p.key AND i.rol='target'),NULL,0,'contrato','contexto','ofertas_y_pares_por_comprobar',
              'Ofertas únicas repetidas frente a otras adjudicaciones comparables retenidas. La cobertura es parcial; comprueba el procedimiento y las fuentes originales.'
              FROM single_bidder_pattern p JOIN case_single_bidder_next m ON m.pattern_key=p.key LEFT JOIN beneficiarios b ON b.nif=p.nif''')
            db.execute("INSERT INTO case_evidence_next SELECT case_key,'contrato','single_bidder_pattern',0,0 FROM case_single_bidder_next")
    cpv_revision = ''
    if all(table_exists(db,name) for name in ('procurement_pattern','procurement_pattern_item','procurement_pattern_window','procurement_pattern_window_item','placsp_meta')):
        coverage = dict(db.execute("SELECT key,value FROM placsp_meta WHERE key IN ('generado','procurement_pattern_source_generation','procurement_pattern_revision','procurement_pattern_version')"))
        if coverage.get('generado') and coverage.get('generado') == coverage.get('procurement_pattern_source_generation') and coverage.get('procurement_pattern_version') == 'minor-cpv-90d-v2' and coverage.get('procurement_pattern_revision'):
            cpv_revision=coverage['procurement_pattern_revision']
            installed.append('procurement_pattern')
            db.execute("INSERT INTO case_procurement_pattern_next SELECT faro_case_key('procurement_cpv',key),key FROM procurement_pattern WHERE faro_corporate_id(nif)=1")
            db.execute('''INSERT INTO case_record_next SELECT m.case_key,'procurement_cpv',NULL,b.id,p.nif,COALESCE(b.nombre,p.nif),NULL,'DIR3 '||p.dir3,p.desde,p.hasta,p.importe_sin_iva,0,'contrato','contexto','objeto_y_ventanas_cpv_por_comprobar',
              'Ventanas de adjudicaciones menores por tipo, órgano y CPV de proyecto agrupadas cuando comparten expedientes. El importe suma una vez cada adjudicación sin IVA; consulta las fuentes.'
              FROM procurement_pattern p JOIN case_procurement_pattern_next m ON m.pattern_key=p.key LEFT JOIN beneficiarios b ON b.nif=p.nif''')
            db.execute("INSERT INTO case_evidence_next SELECT case_key,'contrato','procurement_pattern',0,0 FROM case_procurement_pattern_next")
    db.execute('''UPDATE case_record_next SET familias = COALESCE((SELECT group_concat(familia, ',') FROM
      (SELECT DISTINCT familia FROM case_evidence_next e WHERE e.case_key=case_record_next.key ORDER BY familia)), familias)''')
    db.execute('''UPDATE case_record_next SET calidad = CASE
      WHEN tipo='single_bidder' THEN 'ofertas_y_pares_por_comprobar'
      WHEN tipo='procurement_cpv' THEN 'objeto_y_ventanas_cpv_por_comprobar'
      WHEN tipo IN ('minor','procurement_lead') THEN 'tipo_y_base_no_verificados'
      WHEN familias LIKE '%registro%' OR familias LIKE '%contrato%' OR familias LIKE '%sanciones%' THEN 'concesion_identificada_relacion_por_comprobar'
      ELSE 'concesion_identificada' END,
      razon = CASE
      WHEN tipo IN ('minor','procurement_lead','single_bidder','procurement_cpv') THEN razon
      WHEN familias LIKE '%sanciones%' THEN 'El NIF y la fecha de concesión coinciden con un intervalo de sanción publicado; el alcance y la aplicabilidad jurídica requieren comprobación.'
      WHEN familias LIKE '%registro%' OR familias LIKE '%contrato%' THEN
        'La concesión, NIF y organismo constan en el índice. La relación externa y la identidad de organismo requieren comprobación; no se acredita corroboración independiente.'
      ELSE 'La concesión, NIF y organismo constan en el índice. Las reglas de importes, recurrencia y estadística usan la misma fuente BDNS y no son corroboración independiente.' END''')
    if table_exists(db, 'case_verified_fact'):
        db.execute('''UPDATE case_record_next SET prioridad=CASE
          WHEN EXISTS (SELECT 1 FROM case_fact_strength f WHERE f.case_key=case_record_next.key AND (f.n>=2 OR f.contradiction=1)) THEN 'alta'
          WHEN EXISTS (SELECT 1 FROM case_fact_strength f WHERE f.case_key=case_record_next.key AND f.n=1) THEN 'normal'
          ELSE prioridad END,
          calidad=CASE WHEN EXISTS (SELECT 1 FROM case_fact_strength f WHERE f.case_key=case_record_next.key AND f.n>=1) THEN 'hecho_externo_verificado' ELSE calidad END,
          razon=CASE
          WHEN EXISTS (SELECT 1 FROM case_fact_strength f WHERE f.case_key=case_record_next.key AND (f.n>=2 OR f.contradiction=1))
            THEN 'Una contradicción documentada o dos hechos externos verificados se vinculan a la misma concesión y organismo. Prioridad de revisión, no prueba de irregularidad.'
          WHEN EXISTS (SELECT 1 FROM case_fact_strength f WHERE f.case_key=case_record_next.key AND f.n=1)
            THEN 'Un hecho externo verificado se vincula a una concesión y organismo. No hay corroboración externa independiente suficiente para prioridad alta.'
          ELSE razon END WHERE tipo='grant' ''')
    for name in ('case_evidence', 'case_grant', 'case_record', 'case_qualified_fact', 'case_procurement_lead','case_single_bidder','case_procurement_pattern'):
        db.execute(f'DROP TABLE IF EXISTS {name}')
    for name in ('case_record', 'case_grant', 'case_evidence', 'case_qualified_fact', 'case_procurement_lead','case_single_bidder','case_procurement_pattern'):
        db.execute(f'ALTER TABLE {name}_next RENAME TO {name}')
    db.execute('CREATE INDEX case_record_date ON case_record(fecha DESC, key)')
    db.execute('CREATE INDEX case_record_beneficiario ON case_record(beneficiario_id, fecha DESC)')
    count = db.execute('SELECT COUNT(*) FROM case_record').fetchone()[0]
    for key, val in [('case_projection_version', VERSION), ('case_projection_sources', ','.join(installed)),
                     ('case_detector_generation', generation[0]),
                     ('case_projection_at', time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())), ('case_procurement_lead_revision',lead_revision), ('case_programme_share_revision',programme_revision), ('case_registry_extinction_revision',registry_revision), ('case_sanction_overlap_revision',sanction_revision), ('case_single_bidder_revision',bidder_revision), ('case_procurement_pattern_revision',cpv_revision)]:
        db.execute('INSERT INTO meta(key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value', (key, val))
    return count

def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--db', type=Path, required=True)
    args = parser.parse_args()
    if not args.db.is_file(): parser.error('--db must name an existing index')
    db = sqlite3.connect(args.db)
    db.execute('PRAGMA busy_timeout=8000')
    db.execute('PRAGMA temp_store=FILE')
    try:
        db.execute('BEGIN IMMEDIATE')
        count = materialize(db, progress=True)
        db.commit()
        print(f'Proyección lista: {count} casos')
    except BaseException:
        db.rollback()
        raise
    finally:
        db.close()

if __name__ == '__main__': main()
