#!/usr/bin/env python3
"""Archive and restore legacy minor-contract clusters around detector rebuilds.

Use --db on an offline staged copy. Archive once before rebuilding contracts;
restore afterwards. Archived rows are unverified historical context, not new
threshold findings. Original fields and all child rows are preserved in the
archive; restored IDs are tracked and may differ from their original IDs.
"""
from __future__ import annotations

import argparse
from collections import Counter
import sqlite3
from datetime import datetime, timezone
from pathlib import Path


def quote(value: str) -> str:
    return '"' + value.replace('"', '""') + '"'


def columns(db: sqlite3.Connection, table: str) -> list[str]:
    return [r[1] for r in db.execute(f'PRAGMA table_info({quote(table)})')]


def table_exists(db: sqlite3.Connection, table: str) -> bool:
    return db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?", (table,)).fetchone() is not None


def archive(db: sqlite3.Connection) -> tuple[int, int, int]:
    if table_exists(db, 'legacy_minor_parent'):
        return counts(db)
    for table in ('alert_contrato', 'alert_contrato_pieza', 'alert_contrato_item'):
        if not table_exists(db, table):
            raise ValueError(f'Missing required table {table}; archive must run before rebuilding')
    db.execute("CREATE TABLE legacy_minor_parent AS SELECT * FROM alert_contrato WHERE nivel='menor_umbral'")
    db.execute('CREATE UNIQUE INDEX legacy_minor_parent_id ON legacy_minor_parent(id)')
    for child, target in (('alert_contrato_pieza', 'legacy_minor_pieza'), ('alert_contrato_item', 'legacy_minor_item')):
        db.execute(f'CREATE TABLE {quote(target)} AS SELECT x.* FROM {quote(child)} x JOIN legacy_minor_parent a ON a.id=x.alert_id')
        db.execute(f'CREATE INDEX {quote(target + "_id")} ON {quote(target)}(alert_id)')
    db.execute('CREATE TABLE legacy_minor_lineage (original_id INTEGER PRIMARY KEY, restored_id INTEGER NOT NULL UNIQUE)')
    db.execute('CREATE TABLE legacy_minor_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)')
    version = db.execute("SELECT value FROM meta WHERE key='built_at'").fetchone() if table_exists(db, 'meta') else None
    detector_version = db.execute("SELECT value FROM placsp_meta WHERE key='generado'").fetchone() if table_exists(db, 'placsp_meta') else None
    db.executemany('INSERT INTO legacy_minor_meta VALUES (?,?)', [
        ('version', 'legacy-minor-v1'), ('classification', 'unverified_historical_context'),
        ('source_built_at', str(version[0]) if version else 'unknown'),
        ('placsp_generado', str(detector_version[0]) if detector_version else 'unknown'),
        ('archived_at', datetime.now(timezone.utc).isoformat()),
    ])
    return counts(db)


def counts(db: sqlite3.Connection) -> tuple[int, int, int]:
    return tuple(db.execute(f'SELECT COUNT(*) FROM {quote(t)}').fetchone()[0] for t in ('legacy_minor_parent', 'legacy_minor_pieza', 'legacy_minor_item'))


def restore(db: sqlite3.Connection) -> tuple[int, int, int]:
    if not table_exists(db, 'legacy_minor_parent') or not table_exists(db, 'legacy_minor_lineage'):
        raise ValueError('No legacy archive; run archive before rebuilding')
    parent_cols = columns(db, 'legacy_minor_parent')
    target_cols = set(columns(db, 'alert_contrato'))
    if not set(parent_cols).issubset(target_cols) or 'id' not in parent_cols:
        raise ValueError('Contract schema cannot preserve all archived parent fields')
    children = [('legacy_minor_pieza', 'alert_contrato_pieza'), ('legacy_minor_item', 'alert_contrato_item')]
    for saved, target in children:
        if not table_exists(db, target) or not set(columns(db, saved)).issubset(columns(db, target)):
            raise ValueError(f'Contract schema cannot preserve all archived {saved} fields')
    parent_rest = [c for c in parent_cols if c != 'id']
    equality = ' AND '.join(f't.{quote(c)} IS s.{quote(c)}' for c in parent_rest)
    restored = 0
    for original_id, in db.execute('SELECT id FROM legacy_minor_parent ORDER BY id'):
        mapping = db.execute('SELECT restored_id FROM legacy_minor_lineage WHERE original_id=?', (original_id,)).fetchone()
        current = mapping[0] if mapping else original_id
        valid = current is not None and db.execute(
            f'SELECT 1 FROM alert_contrato t JOIN legacy_minor_parent s ON s.id=? WHERE t.id=? AND {equality}',
            (original_id, current)).fetchone() is not None
        if valid:
            for saved, target in children:
                child_cols = [c for c in columns(db, saved) if c != 'alert_id']
                names = ','.join(quote(c) for c in child_cols)
                archived_rows = Counter(db.execute(f'SELECT {names} FROM {quote(saved)} WHERE alert_id=?', (original_id,)).fetchall())
                present_rows = Counter(db.execute(f'SELECT {names} FROM {quote(target)} WHERE alert_id=?', (current,)).fetchall())
                if archived_rows != present_rows:
                    valid = False
                    break
        if valid and not mapping and db.execute('SELECT 1 FROM legacy_minor_lineage WHERE restored_id=? AND original_id!=?', (current, original_id)).fetchone():
            valid = False
        if valid and not mapping:
            db.execute('INSERT INTO legacy_minor_lineage (original_id,restored_id) VALUES (?,?)', (original_id, current))
        if not valid:
            current = db.execute('SELECT MAX(COALESCE((SELECT MAX(id) FROM alert_contrato),0), COALESCE((SELECT MAX(restored_id) FROM legacy_minor_lineage),0))+1').fetchone()[0]
            names = ','.join(quote(c) for c in parent_rest)
            db.execute(f'INSERT INTO alert_contrato (id,{names}) SELECT ?,{names} FROM legacy_minor_parent WHERE id=?', (current, original_id))
            db.execute('INSERT INTO legacy_minor_lineage (original_id,restored_id) VALUES (?,?) ON CONFLICT(original_id) DO UPDATE SET restored_id=excluded.restored_id', (original_id, current))
        if not valid:
            for saved, target in children:
                child_cols = [c for c in columns(db, saved) if c != 'alert_id']
                names = ','.join(quote(c) for c in child_cols)
                db.execute(f'INSERT INTO {quote(target)} (alert_id,{names}) SELECT ?,{names} FROM {quote(saved)} WHERE alert_id=?', (current, original_id))
        restored += 1
    mapped = db.execute('SELECT COUNT(*) FROM legacy_minor_lineage').fetchone()[0]
    expected, pieces, items = counts(db)
    if mapped != expected or restored != expected:
        raise ValueError('Legacy restoration did not map every archived cluster')
    if table_exists(db, 'placsp_meta'):
        db.execute("INSERT INTO placsp_meta(key,value) VALUES ('alertas_menor_umbral_historico',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value", (str(restored),))
    return restored, pieces, items


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--db', required=True, type=Path)
    parser.add_argument('action', choices=('archive','restore'))
    args = parser.parse_args()
    if not args.db.is_file(): parser.error('--db must name an existing staged index')
    db = sqlite3.connect(args.db)
    db.execute('PRAGMA busy_timeout=8000')
    try:
        db.execute('BEGIN IMMEDIATE')
        result = archive(db) if args.action == 'archive' else restore(db)
        db.commit()
        print(f'{args.action}: {result[0]} parents, {result[1]} pieces, {result[2]} grant items')
    except BaseException:
        db.rollback()
        raise
    finally:
        db.close()

if __name__ == '__main__': main()
