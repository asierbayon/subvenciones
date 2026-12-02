#!/usr/bin/env python3
"""Compare two BORME match generations by stable corporate NIF."""
from __future__ import annotations
import argparse
from collections import defaultdict
from datetime import datetime, timezone
import json
from pathlib import Path
import sqlite3

try:
    from .official_sources import classify_id
except ImportError:
    from official_sources import classify_id


def rows(db: sqlite3.Connection) -> dict[str, set[tuple[str,str,str]]]:
    result=defaultdict(set)
    for nif,registry,confidence,source_nifs in db.execute("SELECT nif,registro_key,confianza,nif_borme FROM borme_empresa WHERE nif!=''"):
        if classify_id(nif)[1] != 'corporate': continue
        if registry:
            ids=','.join(sorted({part.strip().upper() for part in (source_nifs or '').split(',') if part.strip()}))
            result[nif].add((registry,confidence or '',ids))
    return dict(result)


def compare(before: sqlite3.Connection, after: sqlite3.Connection) -> tuple[dict[str,int],list[dict]]:
    old,new=rows(before),rows(after)
    details=[]
    counts={'gained':0,'lost':0,'changed_registry':0,'changed_match_details':0,'nif_contradiction':0,'unchanged':0}
    for nif in sorted(old.keys() | new.keys()):
        a=old.get(nif,set()); b=new.get(nif,set())
        if not a: status='gained'
        elif not b: status='lost'
        elif {r[0] for r in a} != {r[0] for r in b}: status='changed_registry'
        elif a != b: status='changed_match_details'
        else: status='unchanged'
        counts[status]+=1
        published={value for r in b for value in r[2].split(',') if classify_id(value)[1]=='corporate'}
        contradiction=bool(published and published != {nif})
        if contradiction: counts['nif_contradiction']+=1
        if status != 'unchanged' or contradiction:
            details.append({'nif':nif,'status':status,'nif_contradiction':contradiction,'before':sorted(a),'after':sorted(b)})
    return counts,details


def publish(db: sqlite3.Connection, counts: dict[str,int], details: list[dict], before_label: str, before_generation: str = '') -> None:
    db.execute('SAVEPOINT borme_audit')
    try:
        db.execute('DROP TABLE IF EXISTS borme_match_audit_next')
        db.execute('DROP TABLE IF EXISTS borme_match_audit_detail_next')
        db.execute('CREATE TABLE borme_match_audit_next (key TEXT PRIMARY KEY,value TEXT NOT NULL)')
        db.execute('CREATE TABLE borme_match_audit_detail_next (nif TEXT PRIMARY KEY,status TEXT NOT NULL,nif_contradiction INTEGER NOT NULL,before_json TEXT NOT NULL,after_json TEXT NOT NULL)')
        has_meta=db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='borme_meta'").fetchone()
        version=db.execute("SELECT valor FROM borme_meta WHERE clave='generado_en'").fetchone() if has_meta else None
        info={**{k:str(v) for k,v in counts.items()},'before':before_label,'before_generation':before_generation,'created_at':datetime.now(timezone.utc).isoformat(),'borme_generation':version[0] if version else ''}
        db.executemany('INSERT INTO borme_match_audit_next VALUES (?,?)',info.items())
        db.executemany('INSERT INTO borme_match_audit_detail_next VALUES (?,?,?,?,?)',[(r['nif'],r['status'],int(r['nif_contradiction']),json.dumps(r['before']),json.dumps(r['after'])) for r in details])
        for table in ('borme_match_audit','borme_match_audit_detail'):
            db.execute(f'DROP TABLE IF EXISTS {table}')
            db.execute(f'ALTER TABLE {table}_next RENAME TO {table}')
        db.execute('RELEASE borme_audit')
    except Exception:
        db.execute('ROLLBACK TO borme_audit')
        db.execute('RELEASE borme_audit')
        raise


def main() -> None:
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--before',type=Path,required=True)
    parser.add_argument('--after',type=Path,required=True)
    parser.add_argument('--publish',action='store_true')
    args=parser.parse_args()
    if not args.before.is_file() or not args.after.is_file(): parser.error('Both index files must exist')
    with sqlite3.connect(f'file:{args.before.resolve()}?mode=ro',uri=True) as before, sqlite3.connect(args.after) as after:
        counts,details=compare(before,after)
        has_meta=before.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='borme_meta'").fetchone()
        baseline=before.execute("SELECT valor FROM borme_meta WHERE clave='generado_en'").fetchone() if has_meta else None
        if args.publish: publish(after,counts,details,str(args.before.name),baseline[0] if baseline else '')
        print(json.dumps(counts,ensure_ascii=False))


if __name__ == '__main__': main()
