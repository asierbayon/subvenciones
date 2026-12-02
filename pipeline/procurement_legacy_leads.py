#!/usr/bin/env python3
"""Find repeat-title leads in retained historical PLACSP rows, for source verification."""
from __future__ import annotations
import argparse
from collections import defaultdict
from datetime import date
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import re
import sqlite3
import unicodedata

try:
    from .official_sources import classify_id
except ImportError:
    from official_sources import classify_id


def title_key(value: str) -> str:
    folded = ''.join(c for c in unicodedata.normalize('NFKD', value.casefold()) if not unicodedata.combining(c))
    return ' '.join(re.findall(r'[a-z0-9]+', folded))


def materialize(db: sqlite3.Connection) -> int:
    db.execute('SAVEPOINT legacy_leads')
    try:
        result = _materialize(db)
        db.execute('RELEASE legacy_leads')
        return result
    except Exception:
        db.execute('ROLLBACK TO legacy_leads')
        db.execute('RELEASE legacy_leads')
        raise


def _materialize(db: sqlite3.Connection) -> int:
    groups = defaultdict(list)
    observations = {}
    conflicts = set()
    for entry, nif, dir3, day, date_type, title, expediente, lot, feed, url in db.execute('''SELECT entrada_id,nif,dir3,fecha,fecha_tipo,titulo,expediente,lote,fuente,url FROM placsp_contrato WHERE menor=1 AND entrada_id!='' AND nif!='' AND dir3!='' '''):
        if classify_id(nif)[1] != 'corporate' or not re.fullmatch(r'[A-Z][0-9]{8}', dir3):
            continue
        try:
            if date.fromisoformat(day).isoformat() != day: continue
        except (TypeError, ValueError):
            continue
        key = title_key(title or '')
        # Avoid generic short descriptions; this is a strict normalized-title
        # match, not a claim that the underlying work is identical.
        if len(key) < 15 or len(key.split()) < 3 or len(set(key.split())) < 3:
            continue
        identity = (entry, nif, dir3)
        fact = (day, date_type, key, expediente)
        if identity in observations and observations[identity][0] != fact:
            conflicts.add(identity)
        elif identity not in observations:
            observations[identity] = (fact, (lot, feed, url, title))
    for (entry, nif, dir3), (fact, source) in observations.items():
        if (entry, nif, dir3) in conflicts: continue
        day, date_type, title, expediente = fact
        lot, feed, url, original_title = source
        groups[(dir3, nif, title)].append((day, entry, expediente, lot, date_type, feed, url, original_title))
    candidates = []
    for group, members in sorted(groups.items()):
        refs = defaultdict(set)
        for member in members: refs[member[2]].add(member[1])
        members = [member for member in members if len(refs[member[2]]) == 1]
        members.sort()
        start = 0
        for end, item in enumerate(members):
            while (date.fromisoformat(item[0]) - date.fromisoformat(members[start][0])).days > 90: start += 1
            if end + 1 < len(members) and (date.fromisoformat(members[end + 1][0]) - date.fromisoformat(members[start][0])).days <= 90: continue
            window = members[start:end + 1]
            if len({row[1] for row in window}) < 3 or len({row[2] for row in window}) < 3: continue
            key = hashlib.sha256(json.dumps([*group, window[0][0], window[-1][0]], ensure_ascii=False, separators=(',', ':')).encode()).hexdigest()
            candidates.append((key, group, window))
    db.execute('DROP TABLE IF EXISTS procurement_legacy_lead_next')
    db.execute('DROP TABLE IF EXISTS procurement_legacy_lead_item_next')
    db.execute('CREATE TABLE procurement_legacy_lead_next (key TEXT PRIMARY KEY, dir3 TEXT, nif TEXT, titulo_norm TEXT, desde TEXT, hasta TEXT, n INTEGER)')
    db.execute('CREATE TABLE procurement_legacy_lead_item_next (lead_key TEXT, fecha TEXT, entrada_id TEXT, expediente TEXT, lote TEXT, fecha_tipo TEXT, fuente TEXT, url TEXT, titulo TEXT, PRIMARY KEY(lead_key,entrada_id))')
    for key, (dir3, nif, title), window in candidates:
        db.execute('INSERT INTO procurement_legacy_lead_next VALUES (?,?,?,?,?,?,?)', (key, dir3, nif, title, window[0][0], window[-1][0], len(window)))
        db.executemany('INSERT INTO procurement_legacy_lead_item_next VALUES (?,?,?,?,?,?,?,?,?)', [(key, *item) for item in window])
    for name in ('procurement_legacy_lead', 'procurement_legacy_lead_item'):
        db.execute(f'DROP TABLE IF EXISTS {name}')
        db.execute(f'ALTER TABLE {name}_next RENAME TO {name}')
    db.execute('CREATE INDEX procurement_legacy_lead_date ON procurement_legacy_lead(hasta DESC,key)')
    db.execute("INSERT OR REPLACE INTO placsp_meta(key,value) VALUES('procurement_legacy_lead_version','title-dir3-90d-v1')")
    generation = db.execute("SELECT value FROM placsp_meta WHERE key='generado'").fetchone()
    db.execute("INSERT OR REPLACE INTO placsp_meta(key,value) VALUES('procurement_legacy_lead_source_generation',?)", (generation[0] if generation else '',))
    db.execute("INSERT OR REPLACE INTO placsp_meta(key,value) VALUES('procurement_legacy_lead_revision',?)", (datetime.now(timezone.utc).isoformat(),))
    return len(candidates)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--db', required=True, type=Path)
    args = parser.parse_args()
    if not args.db.is_file(): parser.error('Database file does not exist')
    with sqlite3.connect(args.db) as db:
        print(f'{materialize(db)} source-verification leads')


if __name__ == '__main__': main()
