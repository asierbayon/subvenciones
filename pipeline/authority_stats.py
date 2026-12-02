#!/usr/bin/env python3
"""Atomically materialize authority aggregates by exact indexed authority ID.

Nominal grant and guarantee values remain separate. No labels are merged and no
amount is presented as a verified payment. Run against an offline staged index.
"""
from __future__ import annotations
import argparse
import hashlib
import json
import sqlite3
import time
from pathlib import Path


def authority_key(administracion: str, departamento: str, organo: str) -> str:
    value=json.dumps([administracion,departamento,organo],ensure_ascii=False,separators=(',',':'))
    return hashlib.sha256(value.encode()).hexdigest()


def build(db: sqlite3.Connection) -> int:
    policy=db.execute("SELECT value FROM meta WHERE key='source_record_policy'").fetchone()
    generation=db.execute("SELECT value FROM meta WHERE key='source_record_migrated_at'").fetchone()
    if policy != ('distinct_id_v1',) or not generation or not generation[0]:
        raise ValueError('Distinct source IDs and their migration generation are required')
    db.create_function('faro_authority_key',3,authority_key,deterministic=True)
    db.execute('DROP TABLE IF EXISTS authority_stats_next')
    db.execute('DROP TABLE IF EXISTS authority_top_next')
    db.execute('''CREATE TABLE authority_stats_next (
      organismo_id INTEGER PRIMARY KEY, source_key TEXT NOT NULL UNIQUE, n_concesiones INTEGER NOT NULL, n_beneficiarios INTEGER NOT NULL,
      n_subvencion INTEGER NOT NULL, importe_subvencion REAL NOT NULL, n_garantia INTEGER NOT NULL,
      importe_garantia REAL NOT NULL, n_otro INTEGER NOT NULL, n_convocatorias INTEGER NOT NULL,
      fecha_min TEXT, fecha_max TEXT)''')
    db.execute('''INSERT INTO authority_stats_next
      SELECT o.id, faro_authority_key(o.administracion,o.departamento,o.organo), COALESCE(g.n,0), COALESCE(g.beneficiarios,0), COALESCE(g.n_cash,0), COALESCE(g.cash,0),
        COALESCE(g.n_garantia,0), COALESCE(g.garantia,0), COALESCE(g.n_otro,0), COALESCE(v.n,0), g.fecha_min,g.fecha_max
      FROM lut_organismo o LEFT JOIN (
        SELECT c.organismo_id,COUNT(*) n,COUNT(DISTINCT c.beneficiario_id) beneficiarios,
          SUM(CASE WHEN i.slug='subvencion' THEN 1 ELSE 0 END) n_cash,
          SUM(CASE WHEN i.slug='subvencion' THEN COALESCE(c.importe,0) ELSE 0 END) cash,
          SUM(CASE WHEN i.slug='garantia' THEN 1 ELSE 0 END) n_garantia,
          SUM(CASE WHEN i.slug='garantia' THEN COALESCE(c.importe,0) ELSE 0 END) garantia,
          SUM(CASE WHEN i.slug NOT IN ('subvencion','garantia') THEN 1 ELSE 0 END) n_otro,
          MIN(c.fecha) fecha_min, MAX(c.fecha) fecha_max
        FROM concesion c JOIN lut_instrumento i ON i.id=c.instrumento_id GROUP BY c.organismo_id
      ) g ON g.organismo_id=o.id LEFT JOIN (
        SELECT organismo_id,COUNT(*) n FROM convocatoria GROUP BY organismo_id
      ) v ON v.organismo_id=o.id WHERE g.n IS NOT NULL OR v.n IS NOT NULL''')
    db.execute('''CREATE TABLE authority_top_next (
      organismo_id INTEGER NOT NULL, rank INTEGER NOT NULL, beneficiario_id INTEGER NOT NULL,
      nombre TEXT NOT NULL, n INTEGER NOT NULL, importe REAL NOT NULL,
      PRIMARY KEY(organismo_id,rank)) WITHOUT ROWID''')
    db.execute('''INSERT INTO authority_top_next
      SELECT organismo_id,rank,beneficiario_id,nombre,n,importe FROM (
        SELECT organismo_id,beneficiario_id,nombre,n,importe,
          ROW_NUMBER() OVER (PARTITION BY organismo_id ORDER BY importe DESC,beneficiario_id) AS rank
        FROM (
          SELECT c.organismo_id,b.id AS beneficiario_id,MAX(p.nombre) AS nombre,COUNT(*) AS n,SUM(COALESCE(c.importe,0)) AS importe
          FROM concesion c JOIN beneficiario b ON b.id=c.beneficiario_id
          JOIN lut_persona p ON p.id=c.persona_id JOIN lut_instrumento i ON i.id=c.instrumento_id
          WHERE i.slug='subvencion' AND substr(p.nif,1,1) IN ('A','B','C','D','E','F','G','H','J','N','P','Q','R','S','U','V','W')
          GROUP BY c.organismo_id,b.id
        )
      ) WHERE rank<=5''')
    db.execute('DROP TABLE IF EXISTS authority_top')
    db.execute('ALTER TABLE authority_top_next RENAME TO authority_top')
    db.execute('DROP TABLE IF EXISTS authority_stats')
    db.execute('ALTER TABLE authority_stats_next RENAME TO authority_stats')
    db.execute('CREATE INDEX authority_stats_importe ON authority_stats(importe_subvencion DESC,organismo_id)')
    values=[('authority_source_generation',generation[0]),('authority_stats_built_at',time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime())),('authority_stats_version','exact-authority-v3')]
    db.executemany('INSERT INTO meta(key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',values)
    return db.execute('SELECT COUNT(*) FROM authority_stats').fetchone()[0]


def main() -> None:
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--db',required=True,type=Path);args=p.parse_args()
    if not args.db.is_file():p.error('--db must name an existing staged index')
    db=sqlite3.connect(args.db);db.execute('PRAGMA busy_timeout=8000');db.execute('PRAGMA temp_store=FILE')
    try:
        db.execute('BEGIN IMMEDIATE');count=build(db);db.commit();print(f'Exact authorities: {count}')
    except BaseException:db.rollback();raise
    finally:db.close()

if __name__=='__main__':main()
