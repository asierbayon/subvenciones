#!/usr/bin/env python3
"""Materialize contextual recipient-share changes within the same call and full years."""
from __future__ import annotations
import argparse
import hashlib
import json
from pathlib import Path
import sqlite3
from datetime import datetime, timezone

try:
    from .official_sources import classify_id
except ImportError:
    from official_sources import classify_id


def materialize(db: sqlite3.Connection) -> int:
    meta = dict(db.execute("SELECT key,value FROM meta WHERE key IN ('source_record_policy','detectors_stale','detector_generation')"))
    if meta.get('source_record_policy') != 'distinct_id_v1' or meta.get('detectors_stale') != '0' or not meta.get('detector_generation'):
        raise ValueError('A current distinct-ID source index is required')
    db.create_function('programme_corporate',1,lambda value: int(classify_id(value)[1] == 'corporate'),deterministic=True)
    db.execute('SAVEPOINT programme_share')
    try:
        db.execute('DROP TABLE IF EXISTS temp.programme_base')
        # The historic dataset is bounded to 2018–2021 full calendar years;
        # 2022 stops in March and cannot support a full-year comparison.
        db.execute('''CREATE TEMP TABLE programme_base AS SELECT c.id_convocatoria AS call_id,c.anio,c.beneficiario_id,COUNT(*) AS n,SUM(c.importe) AS amount
          FROM concesion c JOIN lut_instrumento i ON i.id=c.instrumento_id AND i.slug='subvencion'
          WHERE c.anio BETWEEN 2018 AND 2021 AND c.id_convocatoria IS NOT NULL AND c.beneficiario_id IS NOT NULL AND c.importe>=0
          GROUP BY c.id_convocatoria,c.anio,c.beneficiario_id''')
        db.execute('CREATE INDEX temp.programme_base_call ON programme_base(call_id,anio,beneficiario_id)')
        db.execute('DROP TABLE IF EXISTS temp.programme_totals')
        # Denominator includes every source grant, including rows lacking a mapped beneficiary.
        db.execute('''CREATE TEMP TABLE programme_totals AS SELECT c.id_convocatoria AS call_id,c.anio,SUM(c.importe) AS amount
          FROM concesion c JOIN lut_instrumento i ON i.id=c.instrumento_id AND i.slug='subvencion'
          WHERE c.anio BETWEEN 2018 AND 2021 AND c.id_convocatoria IS NOT NULL AND c.importe>=0
          GROUP BY c.id_convocatoria,c.anio''')
        db.execute('CREATE UNIQUE INDEX temp.programme_totals_call ON programme_totals(call_id,anio)')
        db.execute('DROP TABLE IF EXISTS programme_share_next')
        db.execute('DROP TABLE IF EXISTS programme_share_item_next')
        db.execute('''CREATE TABLE programme_share_next(key TEXT PRIMARY KEY,call_id INTEGER,nif TEXT,beneficiario_id INTEGER,anio_anterior INTEGER,anio_actual INTEGER,
          importe_anterior REAL,importe_actual REAL,total_anterior REAL,total_actual REAL,cuota_anterior REAL,cuota_actual REAL)''')
        db.execute('CREATE TABLE programme_share_item_next (pattern_key TEXT NOT NULL,grant_id INTEGER NOT NULL,PRIMARY KEY(pattern_key,grant_id)) WITHOUT ROWID')
        rows = db.execute('''SELECT a.call_id,p.nif,a.beneficiario_id,a.anio,b.anio,a.amount,b.amount,t1.amount,t2.amount
          FROM programme_base a JOIN programme_base b ON b.call_id=a.call_id AND b.beneficiario_id=a.beneficiario_id AND b.anio=a.anio+1
          JOIN programme_totals t1 ON t1.call_id=a.call_id AND t1.anio=a.anio
          JOIN programme_totals t2 ON t2.call_id=b.call_id AND t2.anio=b.anio
          JOIN beneficiario ben ON ben.id=a.beneficiario_id JOIN lut_persona p ON p.id=ben.persona_id
          WHERE t1.amount>=100000 AND t2.amount>=100000 AND a.amount>0 AND b.amount>0
          AND b.amount/t2.amount-a.amount/t1.amount>=0.25 AND b.amount/t2.amount>=2.0*a.amount/t1.amount''')
        records=[]
        for call,nif,beneficiary,year1,year2,amount1,amount2,total1,total2 in rows:
            if classify_id(nif)[1] != 'corporate': continue
            key=hashlib.sha256(json.dumps([call,nif,year1,year2],separators=(',',':')).encode()).hexdigest()
            records.append((key,call,nif,beneficiary,year1,year2,amount1,amount2,total1,total2,amount1/total1,amount2/total2))
        db.executemany('INSERT INTO programme_share_next VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',records)
        for key,call,_nif,beneficiary,year1,year2,*_ in records:
            db.execute('''INSERT INTO programme_share_item_next SELECT ?,c.id FROM concesion c INDEXED BY idx_con_beneficiario
              JOIN lut_instrumento i ON i.id=c.instrumento_id AND i.slug='subvencion'
              WHERE c.id_convocatoria=? AND c.beneficiario_id=? AND c.anio IN (?,?) AND c.importe>=0''',
              (key,call,beneficiary,year1,year2))
        for table in ('programme_share','programme_share_item'):
            db.execute(f'DROP TABLE IF EXISTS {table}')
            db.execute(f'ALTER TABLE {table}_next RENAME TO {table}')
        db.execute("INSERT OR REPLACE INTO meta(key,value) VALUES('programme_share_generation',?)", (meta['detector_generation'],))
        db.execute("INSERT OR REPLACE INTO meta(key,value) VALUES('programme_share_revision',?)", (datetime.now(timezone.utc).isoformat(),))
        db.execute("INSERT OR REPLACE INTO meta(key,value) VALUES('programme_share_eligible_pairs',?)", (str(db.execute('''SELECT COUNT(*) FROM programme_base a JOIN programme_base b ON b.call_id=a.call_id AND b.beneficiario_id=a.beneficiario_id AND b.anio=a.anio+1 JOIN programme_totals t1 ON t1.call_id=a.call_id AND t1.anio=a.anio JOIN programme_totals t2 ON t2.call_id=b.call_id AND t2.anio=b.anio JOIN beneficiario ben ON ben.id=a.beneficiario_id JOIN lut_persona p ON p.id=ben.persona_id WHERE a.amount>0 AND b.amount>0 AND t1.amount>=100000 AND t2.amount>=100000 AND programme_corporate(p.nif)=1''').fetchone()[0]),))
        db.execute('RELEASE programme_share')
        return len(records)
    except Exception:
        db.execute('ROLLBACK TO programme_share')
        db.execute('RELEASE programme_share')
        raise


def main() -> None:
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--db',type=Path,required=True)
    args=parser.parse_args()
    if not args.db.is_file(): parser.error('Database file does not exist')
    with sqlite3.connect(args.db) as db: print(f'{materialize(db)} contextual share changes')


if __name__ == '__main__': main()
