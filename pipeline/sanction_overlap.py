#!/usr/bin/env python3
"""Find date overlaps with captured BDNS sanction intervals for source verification."""
from __future__ import annotations
import argparse
from datetime import date, datetime, timezone
from pathlib import Path
import sqlite3

try:
    from .official_sources import classify_id
except ImportError:
    from official_sources import classify_id


def valid_day(value: object) -> bool:
    try: return isinstance(value,str) and date.fromisoformat(value).isoformat()==value
    except ValueError: return False


def materialize(db: sqlite3.Connection) -> int | None:
    meta=dict(db.execute("SELECT key,value FROM meta WHERE key IN ('source_record_policy','detectors_stale','detector_generation')"))
    if meta.get('source_record_policy')!='distinct_id_v1' or meta.get('detectors_stale')!='0' or not meta.get('detector_generation'):
        raise ValueError('A current distinct-ID grant index is required')
    tables={row[0] for row in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
    available={'official_sanction','official_attempt','official_snapshot'}.issubset(tables)
    db.create_function('faro_sanction_day',1,lambda v:int(valid_day(v)),deterministic=True)
    db.execute('SAVEPOINT sanction_overlap')
    try:
        db.execute('DROP TABLE IF EXISTS sanction_overlap_next')
        db.execute('''CREATE TABLE sanction_overlap_next(grant_id INTEGER NOT NULL,nif TEXT NOT NULL,fingerprint TEXT NOT NULL,snapshot_id INTEGER NOT NULL,
          source_sha256 TEXT NOT NULL,source_url TEXT NOT NULL,sanction_call_number TEXT NOT NULL,grant_call_number TEXT NOT NULL,
          scope_relation TEXT NOT NULL,start_date TEXT NOT NULL,end_date TEXT NOT NULL,issued TEXT NOT NULL,PRIMARY KEY(grant_id,fingerprint)) WITHOUT ROWID''')
        marker=0; eligible=0
        if available:
            marker=db.execute("SELECT COALESCE(MAX(id),0) FROM official_attempt WHERE kind='sanctions' AND status='ok'").fetchone()[0]
            rows=db.execute('''WITH ranked AS (
              SELECT a.*, ROW_NUMBER() OVER(PARTITION BY request_url,request_body,requested_asof ORDER BY id DESC) AS rn
              FROM official_attempt a WHERE kind='sanctions' AND status='ok'),
              latest AS (SELECT * FROM ranked WHERE rn=1),
              facts AS (SELECT s.*,a.request_url,a.id AS attempt_id,o.sha256,
                ROW_NUMBER() OVER(PARTITION BY s.fingerprint ORDER BY a.id DESC) AS occurrence
                FROM latest a JOIN official_sanction s ON s.snapshot_id=a.snapshot_id JOIN official_snapshot o ON o.id=s.snapshot_id)
              SELECT nif,fingerprint,snapshot_id,sha256,request_url,COALESCE(call_number,''),COALESCE(issued,''),start_date,end_date
              FROM facts WHERE occurrence=1''').fetchall()
            for nif,fingerprint,snapshot,sha,url,call,issued,start,end in rows:
                if classify_id(nif)[1]!='corporate' or not valid_day(start) or not valid_day(end) or start>end: continue
                eligible+=1
                db.execute('''INSERT OR IGNORE INTO sanction_overlap_next
                  SELECT c.id,?,?,?,?,?,?,COALESCE(cv.codigo_bdns,''),CASE WHEN ?!='' AND cv.codigo_bdns=? THEN 'misma_convocatoria' ELSE 'otra_o_desconocida' END,?,?,?
                  FROM lut_persona p CROSS JOIN concesion c INDEXED BY idx_con_persona ON c.persona_id=p.id AND c.fecha BETWEEN ? AND ?
                  CROSS JOIN lut_instrumento i ON i.id=c.instrumento_id AND i.slug='subvencion'
                  LEFT JOIN convocatoria cv ON cv.id=c.id_convocatoria
                  WHERE p.nif=? AND faro_sanction_day(c.fecha)=1''',
                  (nif,fingerprint,snapshot,sha,url,call,call,call,start,end,issued,start,end,nif))
        db.execute('DROP TABLE IF EXISTS sanction_overlap')
        db.execute('ALTER TABLE sanction_overlap_next RENAME TO sanction_overlap')
        info={'sanction_overlap_generation':meta['detector_generation'],'sanction_overlap_revision':datetime.now(timezone.utc).isoformat(),
              'sanction_overlap_source_marker':str(marker),'sanction_overlap_eligible_intervals':str(eligible),
              'sanction_overlap_status':'evaluated' if marker else 'unavailable'}
        db.executemany('INSERT OR REPLACE INTO meta(key,value) VALUES (?,?)',info.items())
        count=db.execute('SELECT COUNT(*) FROM sanction_overlap').fetchone()[0]
        db.execute('RELEASE sanction_overlap')
        return count if marker else None
    except Exception:
        db.execute('ROLLBACK TO sanction_overlap'); db.execute('RELEASE sanction_overlap'); raise


def main() -> None:
    parser=argparse.ArgumentParser(description=__doc__); parser.add_argument('--db',type=Path,required=True); args=parser.parse_args()
    if not args.db.is_file(): parser.error('Database file does not exist')
    with sqlite3.connect(args.db) as db:
        count=materialize(db)
        print(f'{count} date-overlap leads, applicability unverified' if count is not None else 'Unavailable: no successful sanction snapshot')


if __name__ == '__main__': main()
