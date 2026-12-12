#!/usr/bin/env python3
"""Fetch bounded official-source snapshots into a separate, auditable layer.

Never changes historical grant totals or creates verified case facts. Successful
snapshots are immutable; failures are logged separately and leave the last good
snapshot intact. The snapshots disclose request parameters and bounded coverage.
"""
from __future__ import annotations

import argparse
import hashlib
import io
import json
import re
import sqlite3
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
import zipfile
from datetime import datetime, timezone
from pathlib import Path

try:
    from .build_index import instrumento_slug
except ImportError:
    from build_index import instrumento_slug

BDNS = 'https://www.subvenciones.gob.es/bdnstrans/api'
MAX_BYTES = 24 * 1024 * 1024
CORPORATE_PREFIXES = frozenset('ABCDEFGHJNPQRSUVW')
NIF = re.compile(r'^([A-Z][0-9]{7}[0-9A-Z]|[0-9]{8}[A-Z])(?:\s|$)', re.I)


def classify_id(value: object) -> tuple[str, str]:
    """Conservatively identify valid legal-entity CIFs; other IDs stay private."""
    text = str(value or '').strip().upper()
    match = NIF.match(text)
    if not match:
        return '', 'unknown_or_masked'
    ident = match.group(1)
    if ident[0].isdigit() or ident[0] in 'XYZKLM':
        return '', 'individual'
    if ident[0] not in CORPORATE_PREFIXES:
        return '', 'unknown_or_foreign'
    total = sum(sum(int(c) for c in str(int(d) * 2)) if i % 2 == 0 else int(d)
                for i,d in enumerate(ident[1:8]))
    digit = (10 - total % 10) % 10
    numeric, letter = str(digit), 'JABCDEFGHI'[digit]
    controls = numeric if ident[0] in 'ABEH' else letter if ident[0] in 'PQS' else numeric + letter
    if ident[-1] not in controls:
        return '', 'invalid_checksum'
    return ident, 'corporate'


def canonical(value: object) -> str:
    return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(',', ':'))


def hash_bytes(value: bytes) -> str:
    return hashlib.sha256(value).hexdigest()


def stamp() -> str:
    return datetime.now(timezone.utc).isoformat()


def nif_of(value: object) -> str:
    return classify_id(value)[0]


def schema(db: sqlite3.Connection) -> None:
    for sql in (
        '''CREATE TABLE IF NOT EXISTS official_snapshot (id INTEGER PRIMARY KEY,kind TEXT NOT NULL,request_url TEXT NOT NULL,request_body TEXT NOT NULL,requested_asof TEXT NOT NULL,retrieved_at TEXT NOT NULL,sha256 TEXT NOT NULL,raw BLOB NOT NULL,coverage TEXT NOT NULL)''',
        '''CREATE TABLE IF NOT EXISTS official_attempt (id INTEGER PRIMARY KEY,kind TEXT NOT NULL,request_url TEXT NOT NULL,request_body TEXT NOT NULL,requested_asof TEXT NOT NULL,attempted_at TEXT NOT NULL,status TEXT NOT NULL,message TEXT NOT NULL,snapshot_id INTEGER)''',
        '''CREATE TABLE IF NOT EXISTS official_grant (snapshot_id INTEGER NOT NULL,grant_id INTEGER NOT NULL,grant_code TEXT,person_id INTEGER,call_id INTEGER,call_number TEXT,nif TEXT,grant_date TEXT,registered_date TEXT,amount REAL,instrument TEXT,raw_json TEXT NOT NULL,PRIMARY KEY(snapshot_id,grant_id)) WITHOUT ROWID''',
        '''CREATE TABLE IF NOT EXISTS official_grant_reconciliation (snapshot_id INTEGER NOT NULL,grant_id INTEGER NOT NULL,status TEXT NOT NULL,reason TEXT NOT NULL,PRIMARY KEY(snapshot_id,grant_id)) WITHOUT ROWID''',
        '''CREATE TABLE IF NOT EXISTS official_call (snapshot_id INTEGER NOT NULL,call_id INTEGER NOT NULL,call_number TEXT NOT NULL,raw_json TEXT NOT NULL,PRIMARY KEY(snapshot_id,call_id)) WITHOUT ROWID''',
        '''CREATE TABLE IF NOT EXISTS official_call_document (snapshot_id INTEGER NOT NULL,call_id INTEGER NOT NULL,document_id INTEGER NOT NULL,published TEXT,modified TEXT,name TEXT,url TEXT NOT NULL,raw_json TEXT NOT NULL,PRIMARY KEY(snapshot_id,call_id,document_id)) WITHOUT ROWID''',
        '''CREATE TABLE IF NOT EXISTS official_call_announcement (snapshot_id INTEGER NOT NULL,call_id INTEGER NOT NULL,announcement_id TEXT NOT NULL,raw_json TEXT NOT NULL,PRIMARY KEY(snapshot_id,call_id,announcement_id)) WITHOUT ROWID''',
        '''CREATE TABLE IF NOT EXISTS official_sanction (snapshot_id INTEGER NOT NULL,fingerprint TEXT NOT NULL,nif TEXT,call_number TEXT,issued TEXT,start_date TEXT,end_date TEXT,raw_json TEXT NOT NULL,PRIMARY KEY(snapshot_id,fingerprint)) WITHOUT ROWID''',
        '''CREATE TABLE IF NOT EXISTS official_invente (snapshot_id INTEGER NOT NULL,source_id TEXT NOT NULL,nif TEXT,name TEXT,dir3 TEXT,legal_form TEXT,raw_json TEXT NOT NULL,PRIMARY KEY(snapshot_id,source_id)) WITHOUT ROWID''',
        '''CREATE TABLE IF NOT EXISTS official_oci (snapshot_id INTEGER NOT NULL,row_number INTEGER NOT NULL,raw_json TEXT NOT NULL,PRIMARY KEY(snapshot_id,row_number)) WITHOUT ROWID''',
    ):
        db.execute(sql)


def parse_page(payload: bytes, kind: str) -> tuple[list[dict], dict]:
    data = json.loads(payload)
    if not isinstance(data, dict) or not isinstance(data.get('content'), list) or not isinstance(data.get('totalElements'), int):
        raise ValueError('Unexpected BDNS page structure')
    rows = data['content']
    if not all(isinstance(row, dict) for row in rows): raise ValueError('Invalid BDNS rows')
    if kind == 'grants' and any(not isinstance(r.get('id'), int) or not isinstance(r.get('idConvocatoria'), int) or not isinstance(r.get('numeroConvocatoria'), str) for r in rows):
        raise ValueError('Grant page missing distinct source and call IDs')
    if kind == 'sanctions' and any('sancionado' not in r or 'inicioInhabilitacion' not in r or 'finInhabilitacion' not in r for r in rows):
        raise ValueError('Sanctions page missing identity or interval fields')
    return rows, {'returned':len(rows),'page':data.get('number'),'page_size':data.get('size'), 'reported_total':data['totalElements'],'last':data.get('last'),'bounded': True}


def parse_call(payload: bytes) -> tuple[dict, dict]:
    row = json.loads(payload)
    if not isinstance(row, dict) or not isinstance(row.get('id'), int) or not str(row.get('codigoBDNS') or '').isdigit():
        raise ValueError('Unexpected BDNS call structure')
    for name in ('documentos','anuncios'):
        if not isinstance(row.get(name, []), list): raise ValueError(f'Invalid call {name}')
    return row, {'call_number':str(row['codigoBDNS']),'documents':len(row.get('documentos',[])),'announcements':len(row.get('anuncios',[])),'downloaded_documents':0}


def tag(element: ET.Element) -> str:
    return element.tag.rsplit('}',1)[-1]


def parse_invente(payload: bytes, asof: str = "") -> tuple[list[dict], dict]:
    root = ET.fromstring(payload)
    if any(tag(x) == 'Fault' for x in root.iter()): raise ValueError('INVENTE SOAP fault')
    method = 'CatalogoEntidades_EnFecha' if asof else 'CatalogoEntidades'
    bodies = [e for e in root if tag(e) == 'Body']
    wrappers = [e for body in bodies for e in body if tag(e) == method + 'Response']
    results = [e for wrapper in wrappers for e in wrapper if tag(e) == method + 'Result']
    if len(bodies) != 1 or len(wrappers) != 1 or len(results) != 1:
        raise ValueError('INVENTE response operation does not match request')
    rows = []
    for element in results[0].iter():
        if tag(element) == 'Datos_Sencillos_Entidad':
            row = {tag(x): (x.text or '').strip() for x in element}
            if not row.get('CodigoInvente'): raise ValueError('INVENTE entity missing source identifier')
            rows.append(row)
    if not rows: raise ValueError('INVENTE response contains no entities')
    if len({r['CodigoInvente'] for r in rows}) != len(rows): raise ValueError('Repeated INVENTE source identifier')
    return rows, {'returned':len(rows),'nif_present':sum(bool(r.get('NIF')) for r in rows),'ownership_percentage':'unknown','historical_continuity':'not_inferred'}


def parse_xlsx(data: bytes) -> list[list[str]]:
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        for info in z.infolist():
            if info.file_size > MAX_BYTES: raise ValueError('XLSX member too large')
        shared = []
        if 'xl/sharedStrings.xml' in z.namelist():
            root = ET.fromstring(z.read('xl/sharedStrings.xml'))
            shared = [''.join(x.text or '' for x in si.iter() if tag(x)=='t') for si in root if tag(si)=='si']
        sheets = sorted(n for n in z.namelist() if re.fullmatch(r'xl/worksheets/sheet\d+\.xml', n))
        if len(sheets) != 1: raise ValueError('Expected exactly one OCI worksheet')
        root = ET.fromstring(z.read(sheets[0])); rows = []
        for row in root.iter():
            if tag(row) != 'row': continue
            cells: dict[int,str] = {}
            for cell in row:
                if tag(cell) != 'c': continue
                ref = cell.attrib.get('r',''); match = re.match(r'([A-Z]+)',ref)
                if not match: raise ValueError('Worksheet cell has no coordinate')
                col=0
                for char in match.group(1): col=col*26+ord(char)-64
                typ=cell.attrib.get('t',''); value=next((x.text or '' for x in cell if tag(x)=='v'),'')
                if typ=='s': value=shared[int(value)]
                elif typ=='inlineStr': value=''.join(x.text or '' for x in cell.iter() if tag(x)=='t')
                cells[col-1]=value
            if cells: rows.append([cells.get(i,'') for i in range(max(cells)+1)])
        if not rows or len(rows[0]) != 6 or rows[0][0].strip() != 'Nombre' or rows[0][1].strip() != 'Alto cargo' or rows[0][2].strip() != 'Ministerio' or rows[0][3].strip() != 'Fecha de cese' or rows[0][4].strip() not in ('Empresa / Atividad autorizada','Empresa / Actividad autorizada') or rows[0][5].strip() != 'Fecha de autorización': raise ValueError('Unexpected OCI authorization columns')
        return rows


def parse_oci(payload: bytes) -> tuple[list[list[str]], dict]:
    with zipfile.ZipFile(io.BytesIO(payload)) as z:
        files = [i for i in z.infolist() if i.filename.lower().endswith('.xlsx')]
        if len(files) != 1 or files[0].file_size > MAX_BYTES: raise ValueError('Unexpected OCI export archive')
        rows=parse_xlsx(z.read(files[0]))
    return rows, {'header':rows[0], 'returned':len(rows)-1, 'nif_available':False, 'identity_match':'name_only_candidate'}

OCI_RESULTS = 'https://transparencia.gob.es/servicios-buscador/buscar.htm?categoria=autorizaciones_ind&lang=es&orderBy=fechaAutorizacion&or=DESC'
INVENTE = 'https://www.pap.hacienda.gob.es/invente2/Servicios/Salida/CatalogoInventeV02/wcfSalida_InventeV02.svc'


def request_spec(kind: str, page: int = 0, page_size: int = 50, call_number: str = '', asof: str = '', nif: str = '') -> tuple[str, bytes | None, dict[str,str]]:
    if page < 0 or not 1 <= page_size <= 1000: raise ValueError('Invalid page or page size')
    if nif and (nif_of(nif) != nif.upper()): raise ValueError('NIF must be a valid legal-entity identifier')
    if asof and kind != 'invente': raise ValueError('As-of is only supported for INVENTE snapshots')
    if nif and kind not in ('grants','sanctions'): raise ValueError('NIF filtering is only supported for BDNS pages')
    if kind in ('grants','sanctions'):
        query = {'vpd':'GE','page':str(page),'pageSize':str(page_size),'order':'fechaAlta' if kind == 'grants' else 'fechaSancion','direccion':'desc'}
        if nif: query['nifCif']=nif.upper()
        return f"{BDNS}/{'concesiones' if kind == 'grants' else 'sanciones'}/busqueda?{urllib.parse.urlencode(query)}",None,{}
    if kind == 'call':
        if not call_number.isdigit(): raise ValueError('Call number must contain digits')
        return f'{BDNS}/convocatorias?{urllib.parse.urlencode({"vpd":"GE","numConv":call_number})}',None,{}
    if kind == 'invente':
        from datetime import date
        if asof:
            try: parsed=date.fromisoformat(asof)
            except ValueError as exc: raise ValueError('Invalid as-of date') from exc
            if parsed.isoformat() != asof: raise ValueError('Invalid as-of date')
        method='CatalogoEntidades_EnFecha' if asof else 'CatalogoEntidades'
        date_xml=f'<Fecha>{asof}T00:00:00</Fecha>' if asof else ''
        body=f'<s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/"><s:Body><{method} xmlns="http://tempuri.org/">{date_xml}</{method}></s:Body></s:Envelope>'.encode()
        return INVENTE,body,{'Content-Type':'text/xml; charset=utf-8','SOAPAction':f'"http://tempuri.org/IwcfSalida_InventeV02/{method}"'}
    if kind == 'oci': return OCI_RESULTS,None,{}
    raise ValueError('Unknown source')


def fetch(url: str, body: bytes | None = None, headers: dict[str,str] | None = None) -> bytes:
    request=urllib.request.Request(url,data=body,headers={'User-Agent':'FaroBDNS/1.0 (public data)', **(headers or {})})
    with urllib.request.urlopen(request,timeout=30) as response:
        if response.status != 200: raise ValueError(f'HTTP {response.status}')
        if urllib.parse.urlsplit(response.geturl()).hostname != urllib.parse.urlsplit(url).hostname:
            raise ValueError('Unexpected cross-host redirect')
        data=response.read(MAX_BYTES+1)
    if len(data)>MAX_BYTES: raise ValueError('Response too large')
    if not data: raise ValueError('Empty response')
    return data


def oci_export_url(html: bytes) -> str:
    from html.parser import HTMLParser
    class Finder(HTMLParser):
        def __init__(self): super().__init__(); self.urls=[]
        def handle_starttag(self, tag_name, attrs):
            if tag_name != 'a': return
            href=dict(attrs).get('href','')
            if '/expTab.htm' in href: self.urls.append(href)
    finder=Finder();finder.feed(html.decode('utf-8'))
    if len(finder.urls) != 1: raise ValueError('OCI results did not contain exactly one export link')
    url=urllib.parse.urljoin('https://transparencia.gob.es', finder.urls[0])
    parts=urllib.parse.urlsplit(url)
    if parts.scheme != 'https' or parts.hostname != 'transparencia.gob.es' or parts.path != '/servicios-buscador/buscar/expTab.htm':
        raise ValueError('OCI export link is not an official endpoint')
    return urllib.parse.quote(url,safe=':/?=&%')

def reconcile_grant(db: sqlite3.Connection, row: dict) -> tuple[str,str]:
    """Compare explicit identifiers and dated values; never alter historical rows."""
    view = db.execute("SELECT 1 FROM sqlite_master WHERE name='concesiones' AND type IN ('table','view')").fetchone()
    meta = db.execute("SELECT 1 FROM sqlite_master WHERE name='meta' AND type='table'").fetchone()
    policy = db.execute("SELECT value FROM meta WHERE key='source_record_policy'").fetchone() if meta else None
    if not view or policy != ('distinct_id_v1',): return 'unavailable', 'Índice histórico completo no disponible.'
    old = db.execute('SELECT nif,codigo_bdns,id_convocatoria,fecha,importe,instrumento_slug FROM concesiones WHERE id=?', (row['id'],)).fetchone()
    if old is None: return 'not_in_history', 'Este ID no aparece en el índice histórico; la equivalencia de espacios de IDs no está verificada.'
    old_nif, old_call, old_call_id, old_date, old_amount, old_instrument = old
    new_nif, new_call = nif_of(row.get('beneficiario')), str(row.get('numeroConvocatoria') or '')
    if not old_nif or not new_nif or not old_call or not new_call: return 'insufficient', 'Falta NIF o número BDNS para contrastar la identidad.'
    if old_nif != new_nif or str(old_call) != new_call: return 'identity_conflict', 'El NIF o número BDNS difiere entre fuentes.'
    if old_call_id is not None and row.get('idConvocatoria') is not None and old_call_id != row['idConvocatoria']:
        return 'insufficient', 'El ID interno de convocatoria difiere; no se ha resuelto su equivalencia.'
    if old_date is None or old_amount is None or not row.get('fechaConcesion') or row.get('importe') is None:
        return 'insufficient', 'Falta fecha o importe para comparar.'
    new_instrument = instrumento_slug(str(row.get('instrumento') or ''))
    if not old_instrument or old_instrument == 'otros' or new_instrument == 'otros':
        return 'insufficient', 'Falta un instrumento comparable.'
    if old_instrument != new_instrument:
        return 'changed', 'Coinciden NIF y convocatoria; el instrumento difiere y requiere comprobación.'
    from datetime import date
    try:
        if date.fromisoformat(old_date).isoformat() != old_date or date.fromisoformat(row['fechaConcesion']).isoformat() != row['fechaConcesion']:
            return 'insufficient', 'Fecha no válida para comparar.'
    except (ValueError, TypeError):
        return 'insufficient', 'Fecha no válida para comparar.'
    from decimal import Decimal, InvalidOperation
    try:
        left, right = Decimal(str(old_amount)), Decimal(str(row['importe']))
        if not left.is_finite() or not right.is_finite(): return 'insufficient', 'Importe no válido para comparar.'
        same_amount = left == right
    except InvalidOperation: return 'insufficient', 'No se pudo comparar el importe.'
    if old_date != row['fechaConcesion'] or not same_amount:
        return 'changed', 'Coinciden NIF y convocatoria; fecha o importe difieren y requieren comprobación.'
    return 'matched', 'Coinciden ID, NIF, convocatoria, fecha, instrumento e importe; equivalencia de espacios de ID pendiente de confirmación oficial.'


# The source snapshot is immutable, but the historical index can change.
UPSERT_RECONCILIATION = '''
    INSERT INTO official_grant_reconciliation VALUES (?,?,?,?)
    ON CONFLICT(snapshot_id,grant_id) DO UPDATE SET status=excluded.status, reason=excluded.reason
'''


def persist(db: sqlite3.Connection, kind: str, url: str, body: bytes | None, asof: str, payload: bytes, export_url: str = '') -> int:
    if kind in ('grants','sanctions'): parsed, coverage=parse_page(payload,kind)
    elif kind == 'call': parsed,coverage=parse_call(payload)
    elif kind == 'invente': parsed,coverage=parse_invente(payload,asof)
    elif kind == 'oci': parsed,coverage=parse_oci(payload); coverage['export_url']=export_url
    else: raise ValueError('Unknown source')
    if kind in ('grants','sanctions'):
        requested = urllib.parse.parse_qs(urllib.parse.urlsplit(url).query)
        if coverage['page'] != int(requested.get('page', ['0'])[0]): raise ValueError('BDNS page number does not match request')
        if coverage['page_size'] != int(requested.get('pageSize', ['50'])[0]): raise ValueError('BDNS page size does not match request')
        requested_nif = requested.get('nifCif', [''])[0].upper()
        if requested_nif and any(nif_of(r.get('beneficiario' if kind == 'grants' else 'sancionado')) != requested_nif for r in parsed): raise ValueError('BDNS response contains a different or missing NIF')
    if kind == 'call':
        requested = urllib.parse.parse_qs(urllib.parse.urlsplit(url).query).get('numConv', [''])[0]
        if coverage['call_number'] != requested: raise ValueError('BDNS call number does not match request')
    if kind in ('grants','sanctions'):
        field = 'beneficiario' if kind == 'grants' else 'sancionado'
        categories: dict[str,int] = {}
        retained = []
        for row in parsed:
            _, category = classify_id(row.get(field))
            categories[category] = categories.get(category, 0) + 1
            if category == 'corporate': retained.append(row)
        coverage['eligibility'] = categories
        coverage['retained_legal_entities'] = len(retained)
        coverage['excluded'] = len(parsed) - len(retained)
        parsed = retained
    if kind == 'invente':
        categories: dict[str,int] = {}
        for row in parsed:
            _, category = classify_id(row.get('NIF'))
            categories[category] = categories.get(category, 0) + 1
        coverage['eligibility'] = categories
        coverage['requested_asof']=asof or 'current'; coverage['asof_semantics']='requested_snapshot_not_continuous_history'
    existing = db.execute('SELECT id,coverage FROM official_snapshot WHERE kind=? AND request_url=? AND request_body=? AND requested_asof=? AND sha256=? ORDER BY id DESC',
        (kind,url,(body or b'').decode('utf-8'),asof,hash_bytes(payload))).fetchall()
    for old_id, old_coverage in existing:
        if kind != 'oci' or json.loads(old_coverage).get('export_url') == export_url:
            if kind == 'grants':
                db.executemany(UPSERT_RECONCILIATION, [(old_id,r['id'],*reconcile_grant(db,r)) for r in parsed])
            db.execute('INSERT INTO official_attempt(kind,request_url,request_body,requested_asof,attempted_at,status,message,snapshot_id) VALUES (?,?,?,?,?,?,?,?)',
                (kind,url,(body or b'').decode('utf-8'),asof,stamp(),'ok','unchanged',old_id))
            return int(old_id)
    cursor=db.execute('INSERT INTO official_snapshot(kind,request_url,request_body,requested_asof,retrieved_at,sha256,raw,coverage) VALUES (?,?,?,?,?,?,?,?)',
        (kind,url,(body or b'').decode('utf-8'),asof,stamp(),hash_bytes(payload),payload,canonical(coverage)))
    snapshot=int(cursor.lastrowid)
    if kind == 'grants':
        db.executemany('INSERT INTO official_grant VALUES (?,?,?,?,?,?,?,?,?,?,?,?)', [(snapshot,r['id'],r.get('codConcesion'),r.get('idPersona'),r.get('idConvocatoria'),r.get('numeroConvocatoria'),nif_of(r.get('beneficiario')),r.get('fechaConcesion'),r.get('fechaAlta'),r.get('importe'),r.get('instrumento'),canonical(r)) for r in parsed])
        db.executemany(UPSERT_RECONCILIATION, [(snapshot,r['id'],*reconcile_grant(db,r)) for r in parsed])
    elif kind == 'sanctions':
        db.executemany('INSERT OR IGNORE INTO official_sanction VALUES (?,?,?,?,?,?,?,?)', [(snapshot,hash_bytes(canonical(r).encode()),nif_of(r.get('sancionado')),r.get('numeroConvocatoria'),r.get('fechaSancion'),r.get('inicioInhabilitacion'),r.get('finInhabilitacion'),canonical(r)) for r in parsed])
    elif kind == 'call':
        call_id=parsed['id']; number=str(parsed['codigoBDNS'])
        db.execute('INSERT INTO official_call VALUES (?,?,?,?)',(snapshot,call_id,number,canonical(parsed)))
        for document in parsed.get('documentos',[]):
            if not isinstance(document,dict) or not isinstance(document.get('id'),int): raise ValueError('Invalid call document ID')
            doc_id=document['id']; ref=f'{BDNS}/convocatorias/documentos?{urllib.parse.urlencode({"idDocumento":doc_id})}'
            db.execute('INSERT INTO official_call_document VALUES (?,?,?,?,?,?,?,?)',(snapshot,call_id,doc_id,document.get('datPublicacion'),document.get('datMod'),document.get('nombreFic'),ref,canonical(document)))
        for announcement in parsed.get('anuncios',[]):
            if not isinstance(announcement,dict) or announcement.get('numAnuncio') is None: raise ValueError('Invalid call announcement ID')
            db.execute('INSERT INTO official_call_announcement VALUES (?,?,?,?)',(snapshot,call_id,str(announcement['numAnuncio']),canonical(announcement)))
    elif kind == 'invente':
        db.executemany('INSERT INTO official_invente VALUES (?,?,?,?,?,?,?)',[(snapshot,r['CodigoInvente'],nif_of(r.get('NIF')),r.get('DenominacionSocial',''),r.get('codigoDir3',''),r.get('FormaJuridica_Descripcion',''),canonical({**r, 'NIF':nif_of(r.get('NIF'))})) for r in parsed])
    else:
        db.executemany('INSERT INTO official_oci VALUES (?,?,?)',[(snapshot,i,canonical(row)) for i,row in enumerate(parsed[1:],1)])
    db.execute('INSERT INTO official_attempt(kind,request_url,request_body,requested_asof,attempted_at,status,message,snapshot_id) VALUES (?,?,?,?,?,?,?,?)',
        (kind,url,(body or b'').decode('utf-8'),asof,stamp(),'ok','',snapshot))
    return snapshot


def sync(db: sqlite3.Connection, kind: str, url: str, body: bytes | None, headers: dict[str,str], asof: str = '', fetcher=fetch) -> int:
    schema(db); db.commit()
    try:
        payload=fetcher(url,body,headers);export_url=''
        if kind == 'oci':
            export_url=oci_export_url(payload);payload=fetcher(export_url,None,{})
        db.execute('BEGIN IMMEDIATE')
        snapshot=persist(db,kind,url,body,asof,payload,export_url)
        db.commit()
        return snapshot
    except Exception as exc:
        db.rollback()
        db.execute('INSERT INTO official_attempt(kind,request_url,request_body,requested_asof,attempted_at,status,message,snapshot_id) VALUES (?,?,?,?,?,?,?,NULL)',
            (kind,url,(body or b'').decode('utf-8'),asof,stamp(),'error',f'{type(exc).__name__}: {exc}'))
        db.commit()
        raise

def reconcile_existing(db: sqlite3.Connection) -> int:
    """Rebuild links for previously captured structured grants without fetching."""
    schema(db)
    count = 0
    for snapshot, raw_json in db.execute('SELECT snapshot_id,raw_json FROM official_grant ORDER BY snapshot_id,grant_id'):
        row = json.loads(raw_json)
        status, reason = reconcile_grant(db, row)
        db.execute(UPSERT_RECONCILIATION, (snapshot, row['id'], status, reason))
        count += 1
    return count


def main() -> None:
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--db',required=True,type=Path)
    parser.add_argument('--kind',choices=('grants','call','sanctions','invente','oci'))
    parser.add_argument('--reconcile',action='store_true',help='Recompare existing official grant snapshots with historical IDs')
    parser.add_argument('--page',type=int,default=0); parser.add_argument('--page-size',type=int,default=50)
    parser.add_argument('--call-number',default='');parser.add_argument('--asof',default='');parser.add_argument('--nif',default='')
    args=parser.parse_args()
    if not args.db.is_file(): parser.error('--db must name an existing staged database')
    if not args.reconcile and not args.kind: parser.error('--kind is required unless --reconcile is used')
    db=sqlite3.connect(args.db);db.execute('PRAGMA busy_timeout=8000')
    try:
        if args.reconcile:
            db.execute('BEGIN IMMEDIATE')
            count=reconcile_existing(db)
            db.commit(); print(f'Reconciled {count} captured grants')
            return
        url,body,headers=request_spec(args.kind,args.page,args.page_size,args.call_number,args.asof,args.nif)
        snapshot=sync(db,args.kind,url,body,headers,args.asof)
        print(f'{args.kind}: saved snapshot {snapshot}')
    finally:
        db.close()

if __name__ == '__main__': main()
