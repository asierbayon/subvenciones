#!/usr/bin/env python3
"""Find later awards where the NIF is co-mentioned in an extinction announcement."""
from __future__ import annotations
import argparse
from datetime import date, datetime, timezone
import json
import re
import sqlite3
from pathlib import Path
from urllib.parse import quote

try:
    from .official_sources import classify_id
except ImportError:
    from official_sources import classify_id


def materialize(db: sqlite3.Connection, borme: sqlite3.Connection) -> int | None:
    meta = dict(db.execute("SELECT key,value FROM meta WHERE key IN ('source_record_policy','detectors_stale','detector_generation')"))
    if meta.get('source_record_policy') != 'distinct_id_v1' or meta.get('detectors_stale') != '0' or not meta.get('detector_generation'):
        raise ValueError('A current distinct-ID grant index is required')
    def valid_day(value: object) -> int:
        try: return int(isinstance(value, str) and date.fromisoformat(value).isoformat() == value)
        except ValueError: return 0
    db.create_function('faro_registry_day', 1, valid_day, deterministic=True)
    db.execute('SAVEPOINT registry_leads')
    try:
        db.execute('DROP TABLE IF EXISTS registry_extinction_lead_next')
        db.execute('''CREATE TABLE registry_extinction_lead_next (grant_id INTEGER NOT NULL,nif TEXT NOT NULL,registro_key TEXT NOT NULL,
          cve TEXT NOT NULL,anuncio TEXT NOT NULL,fecha_publicacion TEXT NOT NULL,fecha_registrada_parser TEXT,nombre_registro TEXT NOT NULL,source_url TEXT NOT NULL,
          PRIMARY KEY(grant_id,cve,anuncio)) WITHOUT ROWID''')
        has_act = bool(borme.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='acto'").fetchone())
        if has_act:
            columns = {row[1] for row in borme.execute('PRAGMA table_info(acto)')}
            has_act = {'nif','registro_key','cve','anuncio','fecha','fecha_disolucion','nombre','cierre'}.issubset(columns)
        has_meta = bool(borme.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='borme_meta'").fetchone())
        source_meta = dict(borme.execute('SELECT clave,valor FROM borme_meta')) if has_meta else {}
        db.execute("INSERT OR REPLACE INTO meta(key,value) VALUES('registry_extinction_source_meta',?)", (json.dumps(source_meta, ensure_ascii=False, sort_keys=True),))
        acts = borme.execute("SELECT nif,registro_key,cve,anuncio,fecha,fecha_disolucion,nombre FROM acto WHERE cierre='extincion' AND nif!=''") if has_act else []
        eligible = 0
        for nif, registro, cve, anuncio, publication, recorded_day, registry_name in acts:
            if classify_id(nif)[1] != 'corporate' or not registro or not re.fullmatch(r'BORME-[A-Z]-[0-9-]+', cve or '') or not anuncio:
                continue
            try:
                if date.fromisoformat(publication).isoformat() != publication: continue
            except (ValueError, TypeError):
                continue
            eligible += 1
            # Registry publication dates document the act and bound the sequence;
            # they do not establish succession, identity continuity or eligibility.
            source = 'https://www.boe.es/diario_borme/txt.php?id=' + quote(cve, safe='-')
            db.execute('''INSERT OR IGNORE INTO registry_extinction_lead_next
              SELECT c.id,?,?,?,?,?,?,?,? FROM lut_persona p CROSS JOIN concesion c INDEXED BY idx_con_persona
                ON c.persona_id=p.id AND c.fecha>? CROSS JOIN lut_instrumento i
                ON i.id=c.instrumento_id AND i.slug='subvencion'
              WHERE p.nif=? AND faro_registry_day(c.fecha)=1''',
              (nif,registro,cve,anuncio,publication,recorded_day or None,registry_name or '',source,publication,nif))
        run_status = 'evaluated' if has_act else 'unavailable_raw_acts'
        recovery = bool(db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='borme_recovery_scope_doc'").fetchone())
        if not has_act and recovery:
            scope = db.execute('SELECT MAX(rowid) FROM borme_recovery_scope').fetchone()[0]
            if scope is not None:
                summary = db.execute("SELECT COUNT(*),SUM(CASE WHEN outcome IN ('pending','failed') THEN 1 ELSE 0 END),SUM(CASE WHEN outcome='matched' THEN 1 ELSE 0 END) FROM borme_recovery_scope_doc WHERE scope_id=?", (scope,)).fetchone()
                if summary[0]:
                    run_status = 'bounded_partial' if summary[1] else 'evaluated_bounded'
                    eligible = summary[2] or 0
                    db.execute('''INSERT OR IGNORE INTO registry_extinction_lead_next
                      SELECT c.id,s.expected_nif,s.registro_key,m.cve,m.anuncio,m.fecha_publicacion,m.fecha_parser,m.nombre_acto,'https://www.boe.es/diario_borme/txt.php?id='||m.cve
                      FROM borme_recovery_scope_doc s JOIN borme_recovery_match m ON m.cve=s.cve AND m.sha256=s.sha256 AND m.beneficiario_id=s.beneficiario_id AND m.registro_key=s.registro_key AND m.nif_co_mencionado=s.expected_nif
                      CROSS JOIN concesion c INDEXED BY idx_con_beneficiario ON c.beneficiario_id=s.beneficiario_id AND c.fecha>m.fecha_publicacion
                      CROSS JOIN lut_persona p ON p.id=c.persona_id AND p.nif=s.expected_nif
                      CROSS JOIN lut_instrumento i ON i.id=c.instrumento_id AND i.slug='subvencion'
                      WHERE s.scope_id=? AND s.outcome='matched' AND faro_registry_day(c.fecha)=1''', (scope,))
                    db.execute("INSERT OR REPLACE INTO meta(key,value) VALUES('registry_extinction_recovery_scope',?)", (str(scope),))
        db.execute('DROP TABLE IF EXISTS registry_extinction_lead')
        db.execute('ALTER TABLE registry_extinction_lead_next RENAME TO registry_extinction_lead')
        db.execute("INSERT OR REPLACE INTO meta(key,value) VALUES('registry_extinction_lead_detector_generation',?)", (meta['detector_generation'],))
        db.execute("INSERT OR REPLACE INTO meta(key,value) VALUES('registry_extinction_run_status',?)", (run_status,))
        db.execute("INSERT OR REPLACE INTO meta(key,value) VALUES('registry_extinction_lead_revision',?)", (datetime.now(timezone.utc).isoformat(),))
        db.execute("INSERT OR REPLACE INTO meta(key,value) VALUES('registry_extinction_eligible_acts',?)", (str(eligible),))
        count = db.execute('SELECT COUNT(*) FROM registry_extinction_lead').fetchone()[0]
        db.execute('RELEASE registry_leads')
        return count if run_status != 'unavailable_raw_acts' else None
    except Exception:
        db.execute('ROLLBACK TO registry_leads')
        db.execute('RELEASE registry_leads')
        raise


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--db', type=Path, required=True)
    parser.add_argument('--borme-db', type=Path)
    parser.add_argument('--recover-selected', action='store_true', help='Recover a bounded set of official CVEs; this does not assert eligibility')
    args = parser.parse_args()
    if not args.db.is_file(): parser.error('Index database must exist')
    if args.recover_selected:
        try:
            from .borme_recovery import recover
        except ImportError:
            from borme_recovery import recover
        with sqlite3.connect(args.db) as db:
            success,total=recover(db)
            print(f'{success} of {total} selected documents verified; other documents were not examined')
    else:
        if not args.borme_db or not args.borme_db.is_file(): parser.error('--borme-db must name an existing database')
        with sqlite3.connect(args.db) as db, sqlite3.connect(f'file:{args.borme_db.resolve()}?mode=ro', uri=True) as borme:
            count=materialize(db,borme)
            print(f'{count} grant-level source-verification leads' if count is not None else 'Unavailable: the retained BORME source has no raw acts')


if __name__ == '__main__': main()
