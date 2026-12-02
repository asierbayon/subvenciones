#!/usr/bin/env python3
"""Inspect a bounded set of official registry announcements for discovery context."""
from __future__ import annotations
import argparse
from datetime import date,datetime,timezone
import hashlib
import json
from pathlib import Path
import re
import sqlite3
from urllib.parse import urlsplit
from urllib.request import Request,urlopen
from xml.etree import ElementTree as ET

try:
    from .borme import TITLE_RE, parse_document, parse_iso_day, parse_short_date
except ImportError:
    from borme import TITLE_RE, parse_document, parse_iso_day, parse_short_date

MAX_DOCUMENTS=30
MAX_BYTES=8*1024*1024
INSCRIPTION_DATE=re.compile(r'\(\s*(\d{1,2}\.\d{1,2}\.\d{2,4})\s*\)\s*\.?\s*$')


def article_evidence(root: ET.Element) -> dict[str,tuple[str,str]]:
    """Extract unambiguous same-article event wording and inscription marker."""
    text=root.find('texto');result={};article='';paragraphs=[]
    if text is None: return result
    def flush():
        if not article: return
        body=' '.join(paragraphs)
        if re.search(r'\b(?:rectificaci[oó]n|revocaci[oó]n|anulaci[oó]n|error)\b',body,re.IGNORECASE): return
        # The compact registry key omits sheet suffixes, so an exact match
        # cannot be established from a suffixed sheet without more evidence.
        if re.search(r'\bH\s+[A-Z]{1,3}\s*-?\s*\d+\s*,\s*[A-Z](?=[.,;\s)]|$)',body,re.IGNORECASE): return
        events=[]
        if re.search(r'(?:^|\.\s+)Cierre provisional\b',body,re.IGNORECASE): events.append('provisional')
        if re.search(r'(?:^|\.\s+)Extinci[oó]n\b',body,re.IGNORECASE): events.append('extincion')
        if re.search(r'(?:^|\.\s+)Disoluci[oó]n\b',body,re.IGNORECASE):
            events.append('voluntaria' if re.search(r'(?:^|\.\s+)Disoluci[oó]n\.\s*Voluntaria\b',body,re.IGNORECASE) else 'disolucion')
        if not events: return
        match=INSCRIPTION_DATE.search(body)
        parsed=parse_short_date(match.group(1)) if match else None
        if match and not parsed: return
        result[article]=('+'.join(sorted(set(events))),parsed or '')
    for node in list(text):
        contents=' '.join(' '.join(node.itertext()).split())
        if node.get('class')=='articulo':
            flush();m=TITLE_RE.match(contents);article=m.group(1) if m else '';paragraphs=[]
        elif article: paragraphs.append(contents)
    flush();return result


def capture(db:sqlite3.Connection,opener=urlopen,limit:int=MAX_DOCUMENTS)->tuple[int,int]:
    if not 1<=limit<=MAX_DOCUMENTS: raise ValueError('Invalid bounded limit')
    meta=dict(db.execute("SELECT key,value FROM meta WHERE key IN ('discovery_version','discovery_case_at','case_projection_at','discovery_generation','detector_generation','detectors_stale','discovery_programme_revision','programme_share_revision','discovery_procurement_revision','discovery_borme_generation')"))
    placsp=db.execute("SELECT value FROM placsp_meta WHERE key='procurement_legacy_lead_revision'").fetchone()
    borme=db.execute("SELECT valor FROM borme_meta WHERE clave='generado_en'").fetchone()
    if meta.get('discovery_version')!='discovery-v2' or not meta.get('discovery_case_at') or meta.get('discovery_case_at')!=meta.get('case_projection_at') or meta.get('detectors_stale')!='0' or not meta.get('detector_generation') or meta.get('discovery_generation')!=meta.get('detector_generation') or not meta.get('programme_share_revision') or meta.get('discovery_programme_revision')!=meta.get('programme_share_revision') or not placsp or meta.get('discovery_procurement_revision')!=placsp[0] or not borme or not borme[0] or meta.get('discovery_borme_generation')!=borme[0]:
        raise ValueError('Current discovery projection required to select documents')
    targets={}
    for raw, in db.execute("SELECT info_json FROM discovery_lead WHERE kind='young' ORDER BY rank"):
        info=json.loads(raw);cve=info.get('dissolution_cve');sheet=info.get('registry_sheet')
        if isinstance(cve,str) and re.fullmatch(r'BORME-[A-Z]-[0-9-]+',cve) and isinstance(sheet,str) and sheet and not sheet.startswith('SIN:'):
            targets.setdefault(cve,set()).add(sheet)
    chosen=list(targets)[:limit]
    db.execute('''CREATE TABLE IF NOT EXISTS discovery_registry_scope(created_at TEXT NOT NULL,case_at TEXT NOT NULL,available_documents INTEGER NOT NULL,selected_documents INTEGER NOT NULL)''')
    db.execute('''CREATE TABLE IF NOT EXISTS discovery_registry_scope_doc(scope_id INTEGER NOT NULL,cve TEXT NOT NULL,registry_sheet TEXT NOT NULL,outcome TEXT NOT NULL,sha256 TEXT NOT NULL,PRIMARY KEY(scope_id,cve,registry_sheet)) WITHOUT ROWID''')
    db.execute('''CREATE TABLE IF NOT EXISTS discovery_registry_snapshot(cve TEXT NOT NULL,sha256 TEXT NOT NULL,publication TEXT NOT NULL,payload BLOB NOT NULL,PRIMARY KEY(cve,sha256)) WITHOUT ROWID''')
    db.execute('''CREATE TABLE IF NOT EXISTS discovery_registry_match(scope_id INTEGER NOT NULL,cve TEXT NOT NULL,registry_sheet TEXT NOT NULL,anuncio TEXT NOT NULL,sha256 TEXT NOT NULL,event_date TEXT NOT NULL,date_role TEXT NOT NULL,publication TEXT NOT NULL,event_type TEXT NOT NULL,source_url TEXT NOT NULL,retrieved_at TEXT NOT NULL,PRIMARY KEY(scope_id,cve,registry_sheet,anuncio)) WITHOUT ROWID''')
    db.execute('''CREATE TABLE IF NOT EXISTS discovery_registry_attempt(scope_id INTEGER NOT NULL,cve TEXT NOT NULL,attempted_at TEXT NOT NULL,status TEXT NOT NULL,sha256 TEXT NOT NULL,reason TEXT NOT NULL)''')
    cur=db.execute('INSERT INTO discovery_registry_scope VALUES (?,?,?,?)',(datetime.now(timezone.utc).isoformat(),meta['case_projection_at'],len(targets),len(chosen)))
    scope=cur.lastrowid
    db.executemany('INSERT INTO discovery_registry_scope_doc VALUES (?,?,?,?,?)',[(scope,cve,sheet,'pending','') for cve in chosen for sheet in sorted(targets[cve])]);db.commit()
    success=0
    for cve in chosen:
        now=datetime.now(timezone.utc).isoformat();url='https://www.boe.es/diario_borme/xml.php?id='+cve
        try:
            with opener(Request(url,headers={'User-Agent':'FaroBDNS/1.0'}),timeout=20) as response:
                final=urlsplit(response.geturl())
                if response.status!=200 or final.scheme!='https' or final.hostname!='www.boe.es': raise ValueError('Unexpected response')
                payload=response.read(MAX_BYTES+1)
            if len(payload)>MAX_BYTES: raise ValueError('Document too large')
            root=ET.fromstring(payload);publication=parse_iso_day(root.findtext('metadatos/fecha_publicacion') or '')
            if (root.findtext('metadatos/identificador') or '').strip()!=cve or not publication or root.find('texto') is None: raise ValueError('Invalid official metadata')
            if date.fromisoformat(publication).isoformat()!=publication: raise ValueError('Invalid publication date')
            evidence=article_evidence(root);acts=parse_document(payload);digest=hashlib.sha256(payload).hexdigest()
            with db:
                db.execute('INSERT OR IGNORE INTO discovery_registry_snapshot VALUES (?,?,?,?)',(cve,digest,publication,payload))
                for sheet in targets[cve]:
                    matches=[a for a in acts if a.registro_key==sheet and a.disolucion and a.fecha_disolucion and a.cierre not in ('fusion','escision') and a.anuncio in evidence and (not evidence[a.anuncio][1] or evidence[a.anuncio][1]<=publication)]
                    db.execute('UPDATE discovery_registry_scope_doc SET outcome=?,sha256=? WHERE scope_id=? AND cve=? AND registry_sheet=?',('matched' if matches else 'unmatched',digest,scope,cve,sheet))
                    for act in matches:
                        event_type,inscription=evidence[act.anuncio]
                        role='inscription' if inscription else 'publication'
                        event_date=inscription if role=='inscription' else publication
                        db.execute('INSERT OR IGNORE INTO discovery_registry_match VALUES (?,?,?,?,?,?,?,?,?,?,?)',(scope,cve,sheet,act.anuncio,digest,event_date,role,publication,event_type,url,now))
                db.execute('INSERT INTO discovery_registry_attempt VALUES (?,?,?,?,?,?)',(scope,cve,now,'ok',digest,''))
            success+=1
        except Exception as error:
            with db:
                db.execute("UPDATE discovery_registry_scope_doc SET outcome='failed' WHERE scope_id=? AND cve=?",(scope,cve))
                db.execute('INSERT INTO discovery_registry_attempt VALUES (?,?,?,?,?,?)',(scope,cve,now,'failed','',type(error).__name__))
    return success,len(chosen)


def main()->None:
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--db',required=True,type=Path);parser.add_argument('--limit',type=int,default=MAX_DOCUMENTS);args=parser.parse_args()
    if not args.db.is_file():parser.error('Database file does not exist')
    with sqlite3.connect(args.db) as db:
        ok,total=capture(db,limit=args.limit);print(f'{ok}/{total} selected registry documents captured; other documents were not examined')


if __name__=='__main__':main()
