#!/usr/bin/env python3
"""Contextual single-offer patterns against observed, comparable PLACSP rows."""
from __future__ import annotations
import argparse
from collections import defaultdict
from datetime import date, datetime, timezone
import hashlib
import json
from pathlib import Path
import re
import sqlite3

try:
    from .official_sources import classify_id
except ImportError:
    from official_sources import classify_id


def materialize(db: sqlite3.Connection) -> int:
    meta = dict(db.execute('SELECT key,value FROM placsp_meta'))
    if meta.get('parser_identity_version') != 'lot-v2' or not meta.get('generado'):
        raise ValueError('A completed lot-aware PLACSP capture is required')
    if 'multiples_adjudicatarios' not in {row[1] for row in db.execute('PRAGMA table_info(placsp_contrato)')}:
        raise ValueError('Multi-recipient provenance is unavailable; reingest the source before evaluating peers')
    db.execute('SAVEPOINT single_bidder_peers')
    try:
        # Include only explicit result bidder counts, project CPV, actual award
        # dates/types and unambiguous whole-folder winners; no extrapolation to
        # PLACSP notices discarded by the beneficiary-linked ingest.
        entries={}; conflicts=set(); folder_nifs=defaultdict(set)
        invalid_folders={row[0] for row in db.execute('''SELECT entrada_id FROM placsp_contrato WHERE entrada_id!='' GROUP BY entrada_id HAVING COUNT(DISTINCT nif)>1 OR MAX(lote!='')=1 OR SUM(CASE WHEN multiples_adjudicatarios IS NULL OR multiples_adjudicatarios!=0 THEN 1 ELSE 0 END)>0''')}
        for entry,exp,nif,dir3,kind,day,cpv_json,bids,feed,url,lot,procedure in db.execute('''SELECT entrada_id,expediente,nif,dir3,tipo_contrato,fecha,cpv_proyecto,ofertas_recibidas,fuente,url,lote,procedimiento
          FROM placsp_contrato WHERE fecha_tipo='adjudicacion' AND ofertas_recibidas>0 AND tipo_contrato IN ('1','2','3') AND cpv_proyecto IS NOT NULL AND procedimiento IN ('1','9') AND emergencia=0 AND sin_concurrencia=0 AND multiples_adjudicatarios=0'''):
            if lot or not entry or entry in invalid_folders or not re.fullmatch(r'[A-Z][0-9]{8}',dir3 or '') or classify_id(nif)[1] != 'corporate': continue
            try:
                if date.fromisoformat(day).isoformat()!=day or int(day[:4]) not in range(2018,2022): continue
                cpvs=json.loads(cpv_json)
                if not isinstance(cpvs,list) or not cpvs or any(not isinstance(c,str) or not re.fullmatch(r'\d{8}(?:-\d)?',c) for c in cpvs): continue
            except (TypeError,ValueError): continue
            folder_nifs[(dir3,entry)].add(nif)
            identity=(dir3,entry,nif)
            fact=(exp,kind,day,tuple(sorted(set(cpvs))),bids,procedure)
            if identity in entries and entries[identity][0]!=fact: conflicts.add(identity)
            elif identity not in entries: entries[identity]=(fact,feed,url)
        groups=defaultdict(list)
        for (dir3,entry,nif),(fact,feed,url) in entries.items():
            if (dir3,entry,nif) in conflicts or len(folder_nifs[(dir3,entry)]) != 1: continue
            exp,kind,day,cpvs,bids,procedure=fact
            for cpv in cpvs: groups[(dir3,kind,cpv,int(day[:4]),procedure)].append((entry,exp,nif,day,bids,feed,url))
        candidates=[]; eligible=0
        for group,members in sorted(groups.items()):
            refs=defaultdict(set)
            for entry,exp,*_ in members: refs[exp].add(entry)
            members=[row for row in members if len(refs[row[1]])==1]
            if len(members)<10 or len({row[2] for row in members})<3: continue
            winners=defaultdict(list)
            for row in members:
                winners[row[2]].append(row)
            for nif,all_items in sorted(winners.items()):
                items=[row for row in all_items if row[4]==1]
                if len(all_items)<3: continue
                peers=[row for row in members if row[2]!=nif]
                if len(peers)<7 or len({row[2] for row in peers})<2: continue
                eligible+=1
                if len(items)<3: continue
                rate=sum(row[4]==1 for row in peers)/len(peers)
                own_rate=len(items)/len(all_items)
                if own_rate-rate<0.25 or own_rate<2*rate: continue
                key=hashlib.sha256(json.dumps([*group,nif],separators=(',',':')).encode()).hexdigest()
                candidates.append((key,group,nif,rate,len(peers),own_rate,len(all_items),items,peers,all_items))
        db.execute('DROP TABLE IF EXISTS single_bidder_pattern_next')
        db.execute('DROP TABLE IF EXISTS single_bidder_pattern_item_next')
        db.execute('CREATE TABLE single_bidder_pattern_next(key TEXT PRIMARY KEY,dir3 TEXT,tipo TEXT,cpv TEXT,anio INTEGER,procedimiento TEXT,nif TEXT,peer_count INTEGER,peer_single_count INTEGER,peer_single_share REAL,target_count INTEGER,target_single_count INTEGER,target_single_share REAL)')
        db.execute('CREATE TABLE single_bidder_pattern_item_next(pattern_key TEXT,entrada_id TEXT,expediente TEXT,nif TEXT,fecha TEXT,ofertas INTEGER,fuente TEXT,url TEXT,rol TEXT,PRIMARY KEY(pattern_key,entrada_id)) WITHOUT ROWID')
        for key,(dir3,kind,cpv,year,procedure),nif,rate,n,own_rate,own_n,items,peers,all_items in candidates:
            db.execute('INSERT INTO single_bidder_pattern_next VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)',(key,dir3,kind,cpv,year,procedure,nif,n,sum(row[4]==1 for row in peers),rate,own_n,len(items),own_rate))
            db.executemany('INSERT INTO single_bidder_pattern_item_next VALUES (?,?,?,?,?,?,?,?,?)',[(key,row[0],row[1],row[2],row[3],row[4],row[5],row[6],'target' if row[2]==nif else 'peer') for row in [*all_items,*peers]])
        for table in ('single_bidder_pattern','single_bidder_pattern_item'):
            db.execute(f'DROP TABLE IF EXISTS {table}'); db.execute(f'ALTER TABLE {table}_next RENAME TO {table}')
        info={'single_bidder_source_generation':meta['generado'],'single_bidder_revision':datetime.now(timezone.utc).isoformat(),'single_bidder_eligible_comparisons':str(eligible)}
        db.executemany('INSERT OR REPLACE INTO placsp_meta(key,value) VALUES (?,?)',info.items())
        db.execute('RELEASE single_bidder_peers')
        return len(candidates)
    except Exception:
        db.execute('ROLLBACK TO single_bidder_peers'); db.execute('RELEASE single_bidder_peers'); raise


def main() -> None:
    parser=argparse.ArgumentParser(description=__doc__); parser.add_argument('--db',type=Path,required=True); args=parser.parse_args()
    if not args.db.is_file(): parser.error('Database file does not exist')
    with sqlite3.connect(args.db) as db: print(f'{materialize(db)} contextual peer patterns')


if __name__ == '__main__': main()
