#!/usr/bin/env python3
"""Re-fetch a bounded selection of BORME closure documents; retain original evidence privately."""
from __future__ import annotations
import hashlib
import re
import sqlite3
from datetime import datetime, timezone
from urllib.request import Request, urlopen
from urllib.parse import urlsplit
from xml.etree import ElementTree as ET

try:
    from .borme import parse_document, parse_iso_day
except ImportError:
    from borme import parse_document, parse_iso_day

MAX_DOCUMENTS = 30
MAX_BYTES = 8 * 1024 * 1024


def selection(db: sqlite3.Connection) -> list[tuple]:
    # Aggregated cause/date/CVE select documents to inspect, not verified facts.
    rows = db.execute('''SELECT e.beneficiario_id,e.nif,e.nombre,e.hoja,e.registro_key,e.fuente_dis,e.fecha_disolucion
      FROM borme_empresa e WHERE e.cierre='extincion' AND e.fuente_dis!='' AND EXISTS
      (SELECT 1 FROM concesion c INDEXED BY idx_con_beneficiario JOIN lut_instrumento i ON i.id=c.instrumento_id AND i.slug='subvencion'
       WHERE c.beneficiario_id=e.beneficiario_id AND c.fecha>e.fecha_disolucion) ORDER BY e.fuente_dis,e.beneficiario_id''').fetchall()
    if db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='borme_fuente'").fetchone():
        expanded = set(rows)
        for row in rows:
            for (cve,) in db.execute("SELECT cve FROM borme_fuente WHERE beneficiario_id=? AND tipo='disolucion' AND cve!=''", (row[0],)):
                expanded.add((*row[:5],cve,row[6]))
        rows = sorted(expanded, key=lambda row:(row[5],row[0]))
    return rows


def ensure_schema(db: sqlite3.Connection) -> None:
    db.execute('''CREATE TABLE IF NOT EXISTS borme_recovery_snapshot (cve TEXT NOT NULL,sha256 TEXT NOT NULL,publication TEXT NOT NULL,payload BLOB NOT NULL,PRIMARY KEY(cve,sha256)) WITHOUT ROWID''')
    db.execute('''CREATE TABLE IF NOT EXISTS borme_recovery_attempt (cve TEXT NOT NULL,attempted_at TEXT NOT NULL,status TEXT NOT NULL,sha256 TEXT NOT NULL,detail TEXT NOT NULL)''')
    db.execute('''CREATE TABLE IF NOT EXISTS borme_recovery_match (cve TEXT NOT NULL,sha256 TEXT NOT NULL,beneficiario_id INTEGER NOT NULL,registro_key TEXT NOT NULL,anuncio TEXT NOT NULL,nif_co_mencionado TEXT NOT NULL,nombre_acto TEXT NOT NULL,fecha_publicacion TEXT NOT NULL,fecha_parser TEXT,PRIMARY KEY(cve,sha256,beneficiario_id,registro_key,anuncio)) WITHOUT ROWID''')
    db.execute('''CREATE TABLE IF NOT EXISTS borme_recovery_scope (created_at TEXT NOT NULL,candidates INTEGER NOT NULL,documents INTEGER NOT NULL,selected INTEGER NOT NULL,description TEXT NOT NULL)''')
    db.execute('''CREATE TABLE IF NOT EXISTS borme_recovery_scope_doc (scope_id INTEGER NOT NULL,cve TEXT NOT NULL,beneficiario_id INTEGER NOT NULL,registro_key TEXT NOT NULL,expected_nif TEXT NOT NULL,outcome TEXT NOT NULL,sha256 TEXT NOT NULL,PRIMARY KEY(scope_id,cve,beneficiario_id,registro_key)) WITHOUT ROWID''')


def recover(db: sqlite3.Connection, opener=urlopen, limit: int=MAX_DOCUMENTS) -> tuple[int,int]:
    if limit < 1 or limit > MAX_DOCUMENTS: raise ValueError('limit outside bounded selection')
    candidates=selection(db)
    documents=sorted({row[5] for row in candidates if re.fullmatch(r'BORME-[A-Z]-[0-9-]+',row[5] or '')})
    chosen=documents[:limit]
    ensure_schema(db)
    cursor=db.execute('INSERT INTO borme_recovery_scope VALUES (?,?,?,?,?)', (datetime.now(timezone.utc).isoformat(),len(candidates),len(documents),len(chosen),'Agregados usados solo para seleccionar CVEs; documentos fuera de esta selección no examinados.'))
    scope_id=cursor.lastrowid
    db.executemany('INSERT OR IGNORE INTO borme_recovery_scope_doc VALUES (?,?,?,?,?,?,?)',[(scope_id,doc,bid,registry,nif,'pending','') for bid,nif,_name,_hoja,registry,doc,_seed in candidates if doc in chosen])
    db.commit()
    success=0
    for cve in chosen:
        now=datetime.now(timezone.utc).isoformat()
        try:
            url='https://www.boe.es/diario_borme/xml.php?id='+cve
            with opener(Request(url,headers={'User-Agent':'FaroBDNS/1.0'}),timeout=20) as response:
                if response.status != 200: raise ValueError(f'HTTP {response.status}')
                actual=urlsplit(response.geturl())
                if actual.scheme != 'https' or actual.hostname != 'www.boe.es': raise ValueError('unexpected redirect')
                payload=response.read(MAX_BYTES+1)
            if len(payload)>MAX_BYTES: raise ValueError('document too large')
            root=ET.fromstring(payload)
            ident=(root.findtext('metadatos/identificador') or '').strip()
            publication=parse_iso_day(root.findtext('metadatos/fecha_publicacion') or '')
            if ident != cve or not publication or root.find('texto') is None: raise ValueError('invalid CVE, publication or text')
            acts=parse_document(payload)
            digest=hashlib.sha256(payload).hexdigest()
            with db:
                db.execute('INSERT OR IGNORE INTO borme_recovery_snapshot VALUES (?,?,?,?)',(cve,digest,publication,payload))
                matched = 0
                for bid,nif,_name,_hoja,registry,doc,_seed in candidates:
                    if doc != cve: continue
                    matches = [act for act in acts if act.registro_key == registry and act.cierre == 'extincion' and act.nif == nif]
                    db.execute("UPDATE borme_recovery_scope_doc SET outcome=?,sha256=? WHERE scope_id=? AND cve=? AND beneficiario_id=? AND registro_key=?", ('matched' if matches else 'unmatched',digest,scope_id,cve,bid,registry))
                    for act in matches:
                        matched += 1
                        db.execute('INSERT OR IGNORE INTO borme_recovery_match VALUES (?,?,?,?,?,?,?,?,?)',
                            (cve,digest,bid,registry,act.anuncio,act.nif,act.nombre,act.fecha,act.fecha_disolucion))
                detail = 'CVE y fecha verificados; NIF co-mencionado requiere comprobar su papel.' if matched else 'Sin extinción en la hoja seleccionada con NIF co-mencionado; no se verifica identidad.'
                db.execute('INSERT INTO borme_recovery_attempt VALUES (?,?,?,?,?)',(cve,now,'ok',digest,detail))
            success += 1
        except Exception as error:
            with db:
                db.execute('INSERT INTO borme_recovery_attempt VALUES (?,?,?,?,?)',(cve,now,'failed','',type(error).__name__))
                db.execute("UPDATE borme_recovery_scope_doc SET outcome='failed' WHERE scope_id=? AND cve=?", (scope_id,cve))
    return success,len(chosen)
