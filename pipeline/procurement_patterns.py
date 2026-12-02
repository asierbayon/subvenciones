#!/usr/bin/env python3
"""Materialize documented repeated minor awards as contextual review candidates."""
from __future__ import annotations
import argparse
from collections import defaultdict
from datetime import date
import hashlib
import json
import math
import re
import sqlite3
from pathlib import Path

try:
    from .official_sources import classify_id
except ImportError:
    from official_sources import classify_id


def materialize(db: sqlite3.Connection) -> int:
    db.execute('SAVEPOINT procurement_projection')
    try:
        result = _materialize(db)
        db.execute('RELEASE procurement_projection')
        return result
    except Exception:
        db.execute('ROLLBACK TO procurement_projection')
        db.execute('RELEASE procurement_projection')
        raise


def _materialize(db: sqlite3.Connection) -> int:
    version = db.execute("SELECT value FROM placsp_meta WHERE key='parser_identity_version'").fetchone()
    if version != ('lot-v2',):
        raise ValueError('A clean lot-aware PLACSP capture is required')
    # A source row is an award per winner/lot. Do not infer missing dates,
    # type, monetary base, identity or project classification.
    awards = defaultdict(list)
    seen = {}
    conflicts = set()
    multi_lot = {row[0] for row in db.execute("SELECT entrada_id FROM placsp_contrato WHERE entrada_id != '' GROUP BY entrada_id HAVING COUNT(DISTINCT lote) > 1")}
    for row in db.execute('''SELECT expediente,lote,nif,dir3,tipo_contrato,fecha,importe,cpv_proyecto,fuente,url,entrada_id
        FROM placsp_contrato WHERE menor=1 AND fecha_tipo='adjudicacion' AND importe_fuente='award_tax_exclusive'
          AND importe IS NOT NULL AND importe>=0 AND dir3!='' AND tipo_contrato IN ('1','2','3') AND cpv_proyecto IS NOT NULL'''):
        expediente, lot, nif, issuer, kind, day, amount, raw_cpvs, feed, url, entry = row
        if classify_id(nif)[1] != 'corporate' or not math.isfinite(amount) or not entry or lot or entry in multi_lot or not re.fullmatch(r'[A-Z][0-9]{8}', issuer):
            continue
        try:
            if date.fromisoformat(day).isoformat() != day:
                continue
            cpvs = json.loads(raw_cpvs)
            if not isinstance(cpvs, list):
                continue
        except (ValueError, TypeError):
            continue
        # Duplicate publications across feeds are one award only when all facts agree.
        identity = (issuer, entry, lot, nif)
        if any(not isinstance(cpv, str) or not re.fullmatch(r'\d{8}(?:-\d)?', cpv) for cpv in cpvs):
            continue
        fact = (kind, day, amount, tuple(sorted(cpvs)), expediente)
        if identity in seen and seen[identity][0] != fact:
            conflicts.add(identity)
        elif identity not in seen:
            seen[identity] = (fact, (feed, url, entry))
    for identity, (fact, source) in seen.items():
        if identity in conflicts:
            continue
        issuer, _entry, lot, nif = identity
        kind, day, amount, cpvs, expediente = fact
        for cpv in set(cpvs):
            if isinstance(cpv, str) and cpv:
                awards[(issuer, nif, kind, cpv)].append((day, expediente, lot, amount, *source))
    candidates = []
    eligible_entries = set()
    for group, members in sorted(awards.items()):
        refs = defaultdict(set)
        for member in members: refs[member[1]].add(member[6])
        members = [member for member in members if len(refs[member[1]]) == 1]
        eligible_entries.update((group[0], member[6]) for member in members)
        members.sort()
        start = 0
        for end, member in enumerate(members):
            while (date.fromisoformat(member[0]) - date.fromisoformat(members[start][0])).days > 90:
                start += 1
            # Emit maximal windows only; overlapping windows are retained when
            # neither contains the other and never merged beyond 90 days.
            if end + 1 < len(members) and (date.fromisoformat(members[end + 1][0]) - date.fromisoformat(members[start][0])).days <= 90:
                continue
            episode = members[start:end + 1]
            if len({item[6] for item in episode}) >= 3 and len({item[1] for item in episode}) >= 3:
                key = hashlib.sha256(json.dumps([*group, episode[0][0], episode[-1][0]], ensure_ascii=False, separators=(',', ':')).encode()).hexdigest()
                candidates.append((key, group, episode))
    db.execute('DROP TABLE IF EXISTS procurement_pattern_next')
    db.execute('DROP TABLE IF EXISTS procurement_pattern_item_next')
    db.execute('''CREATE TABLE procurement_pattern_next (key TEXT PRIMARY KEY, dir3 TEXT, nif TEXT, tipo TEXT, cpv_proyecto TEXT, desde TEXT, hasta TEXT, n INTEGER, importe_sin_iva REAL)''')
    db.execute('''CREATE TABLE procurement_pattern_item_next (pattern_key TEXT, fecha TEXT, expediente TEXT, lote TEXT, importe_sin_iva REAL, fuente TEXT, url TEXT, entrada_id TEXT, PRIMARY KEY(pattern_key,entrada_id,lote))''')
    for key, (issuer, nif, kind, cpv), episode in candidates:
        db.execute('INSERT INTO procurement_pattern_next VALUES (?,?,?,?,?,?,?,?,?)', (key, issuer, nif, kind, cpv, episode[0][0], episode[-1][0], len(episode), sum(x[3] for x in episode)))
        db.executemany('INSERT INTO procurement_pattern_item_next VALUES (?,?,?,?,?,?,?,?)', [(key, *item) for item in episode])
    for table in ('procurement_pattern', 'procurement_pattern_item'):
        db.execute(f'DROP TABLE IF EXISTS {table}')
        db.execute(f'ALTER TABLE {table}_next RENAME TO {table}')
    db.execute("INSERT OR REPLACE INTO placsp_meta(key,value) VALUES('procurement_pattern_version','minor-cpv-90d-v1')")
    db.execute("INSERT OR REPLACE INTO placsp_meta(key,value) VALUES('procurement_pattern_eligible_entries',?)", (str(len(eligible_entries)),))
    generation = db.execute("SELECT value FROM placsp_meta WHERE key='generado'").fetchone()
    db.execute("INSERT OR REPLACE INTO placsp_meta(key,value) VALUES('procurement_pattern_source_generation',?)", (generation[0] if generation else '',))
    return len(candidates)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--db', required=True, type=Path)
    args = parser.parse_args()
    if not args.db.is_file():
        parser.error('Database file does not exist')
    with sqlite3.connect(args.db) as db:
        print(f'{materialize(db)} contextual candidates')


if __name__ == '__main__':
    main()
