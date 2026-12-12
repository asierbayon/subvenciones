import io
import json
import sqlite3
import unittest
import zipfile
from pipeline.official_sources import sync, request_spec, parse_oci, parse_invente, oci_export_url, classify_id, reconcile_existing

class OfficialSourcesTest(unittest.TestCase):
    def setUp(self): self.db=sqlite3.connect(':memory:')
    def tearDown(self): self.db.close()
    def test_bounded_grants_and_failed_refresh_keep_last_success(self):
        page={'content':[{'id':101,'idConvocatoria':20,'numeroConvocatoria':'998','codConcesion':'SB101','idPersona':9,'beneficiario':'G31878598 EMPRESA','importe':20,'fechaConcesion':'2026-12-01'}], 'number':0,'size':2,'totalElements':32308108,'last':False}
        url,body,headers=request_spec('grants',page_size=2)
        sid=sync(self.db,'grants',url,body,headers,fetcher=lambda *_:json.dumps(page).encode())
        row=self.db.execute('SELECT grant_id,call_id,call_number,nif FROM official_grant').fetchone()
        self.assertEqual(row,(101,20,'998','G31878598'))
        coverage=json.loads(self.db.execute('SELECT coverage FROM official_snapshot').fetchone()[0])
        self.assertEqual((coverage['reported_total'],coverage['returned'],coverage['bounded']),(32308108,1,True))
        with self.assertRaises(ValueError): sync(self.db,'grants',url,body,headers,fetcher=lambda *_:b'<html>denied</html>')
        self.assertEqual(self.db.execute('SELECT COUNT(*) FROM official_snapshot').fetchone()[0],1)
        self.assertEqual(self.db.execute('SELECT status,snapshot_id FROM official_attempt ORDER BY id').fetchall(), [('ok',sid),('error',None)])
    def test_reconciliation_uses_id_nif_call_date_and_amount_without_overwriting_history(self):
        self.db.execute('CREATE TABLE concesiones (id INTEGER,nif TEXT,codigo_bdns TEXT,id_convocatoria INTEGER,fecha TEXT,importe REAL,instrumento_slug TEXT)')
        self.db.execute("CREATE TABLE meta (key TEXT PRIMARY KEY,value TEXT)")
        self.db.execute("INSERT INTO meta VALUES ('source_record_policy','distinct_id_v1')")
        self.db.executemany('INSERT INTO concesiones VALUES (?,?,?,?,?,?,?)',[(1,'B44728491','42',5,'2020-01-01',100,'subvencion'),(2,'B44728491','42',5,'2020-01-01',100,'subvencion'),(3,'B44728491','42',5,'2020-01-01',100,'subvencion'),(5,'B44728491','42',5,'2020-01-01',100,'garantia'),(6,'B44728491','42',5,'2020-01-01',100,'subvencion')])
        self.db.commit()
        base={'idConvocatoria':5,'numeroConvocatoria':'42','beneficiario':'B44728491 EMPRESA','fechaConcesion':'2020-01-01','importe':100,'instrumento':'Subvención'}
        page={'content':[{**base,'id':1},{**base,'id':2,'importe':101},{**base,'id':3,'numeroConvocatoria':'43'},{**base,'id':4},{**base,'id':5},{**base,'id':6,'fechaConcesion':'2020-02-30'}], 'number':0,'size':6,'totalElements':6,'last':True}
        url,body,headers=request_spec('grants',page_size=6)
        sync(self.db,'grants',url,body,headers,fetcher=lambda *_:json.dumps(page).encode())
        statuses=self.db.execute('SELECT grant_id,status FROM official_grant_reconciliation ORDER BY grant_id').fetchall()
        self.assertEqual(statuses,[(1,'matched'),(2,'changed'),(3,'identity_conflict'),(4,'not_in_history'),(5,'changed'),(6,'insufficient')])
        self.assertEqual(self.db.execute('SELECT importe FROM concesiones WHERE id=2').fetchone()[0],100)
        self.db.execute('DROP TABLE official_grant_reconciliation')
        self.assertEqual(reconcile_existing(self.db),6)
        self.assertEqual(reconcile_existing(self.db),6)
        self.assertEqual(self.db.execute('SELECT status FROM official_grant_reconciliation WHERE grant_id=1').fetchone()[0],'matched')

    def test_unchanged_snapshot_reconciles_against_current_history(self):
        grant = {'id': 1, 'idConvocatoria': 5, 'numeroConvocatoria': '42',
                 'beneficiario': 'B44728491 EMPRESA', 'fechaConcesion': '2020-01-01',
                 'importe': 100, 'instrumento': 'Subvención'}
        raw = json.dumps({'content': [grant], 'number': 0, 'size': 1, 'totalElements': 1, 'last': True}).encode()
        request = request_spec('grants', page_size=1)
        snapshot = sync(self.db, 'grants', *request, fetcher=lambda *_: raw)
        before = self.db.execute('SELECT * FROM official_snapshot').fetchall()
        status_sql = 'SELECT status FROM official_grant_reconciliation'
        self.assertEqual(self.db.execute(status_sql).fetchall(), [('unavailable',)])
        self.db.executescript("""
          CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT);
          INSERT INTO meta VALUES ('source_record_policy','distinct_id_v1');
          CREATE TABLE concesiones (id INTEGER,nif TEXT,codigo_bdns TEXT,id_convocatoria INTEGER,
                                    fecha TEXT,importe REAL,instrumento_slug TEXT);
          INSERT INTO concesiones VALUES (1,'B44728491','42',5,'2020-01-01',100,'subvencion');
        """)
        self.assertEqual(sync(self.db, 'grants', *request, fetcher=lambda *_: raw), snapshot)
        self.assertEqual(self.db.execute(status_sql).fetchall(), [('matched',)])
        self.assertEqual(self.db.execute('SELECT * FROM official_snapshot').fetchall(), before)

    def test_call_documents_keep_publication_and_modification(self):
        data={'id':25,'codigoBDNS':'498146','documentos':[{'id':9,'datPublicacion':'2020-01-01','datMod':'2021-02-02','nombreFic':'doc.pdf'}],'anuncios':[{'numAnuncio':3,'titulo':'aviso'}]}
        url,body,headers=request_spec('call',call_number='498146')
        sync(self.db,'call',url,body,headers,fetcher=lambda *_:json.dumps(data).encode())
        self.assertEqual(self.db.execute('SELECT published,modified FROM official_call_document').fetchone(),('2020-01-01','2021-02-02'))
        self.assertEqual(self.db.execute('SELECT COUNT(*) FROM official_call_announcement').fetchone()[0],1)
    def test_sanction_fingerprint_includes_dates_and_scope(self):
        base={'sancionado':'B44728491 EMPRESA','inicioInhabilitacion':'2024-01-01','finInhabilitacion':'2025-01-01','numeroConvocatoria':'42'}
        page={'content':[base,{**base,'finInhabilitacion':'2026-01-01'}], 'number':0,'size':2,'totalElements':2,'last':True}
        url,body,headers=request_spec('sanctions',page_size=2)
        sync(self.db,'sanctions',url,body,headers,fetcher=lambda *_:json.dumps(page).encode())
        self.assertEqual(self.db.execute('SELECT COUNT(DISTINCT fingerprint) FROM official_sanction').fetchone()[0],2)
    def test_invente_keys_by_snapshot_and_source_id_even_without_nif(self):
        xml=b'<Envelope><Body><CatalogoEntidades_EnFechaResponse><CatalogoEntidades_EnFechaResult><Datos_Sencillos_Entidad><CodigoInvente>INV1</CodigoInvente><NIF></NIF></Datos_Sencillos_Entidad><Datos_Sencillos_Entidad><CodigoInvente>INV2</CodigoInvente><NIF></NIF></Datos_Sencillos_Entidad></CatalogoEntidades_EnFechaResult></CatalogoEntidades_EnFechaResponse></Body></Envelope>'
        rows,coverage=parse_invente(xml,'2020-12-31');self.assertEqual(len(rows),2);self.assertEqual(coverage['ownership_percentage'],'unknown')
        url,body,headers=request_spec('invente',asof='2020-12-31')
        self.assertIn(b'2020-12-31T00:00:00',body); self.assertIn('EnFecha',headers['SOAPAction'])
        sync(self.db,'invente',url,body,headers,'2020-12-31',fetcher=lambda *_:xml)
        self.assertEqual(self.db.execute('SELECT COUNT(*) FROM official_invente').fetchone()[0],2)
    def test_asof_rejects_current_response_and_retains_last_good(self):
        current=b'<Envelope><Body><CatalogoEntidadesResponse><CatalogoEntidadesResult><Datos_Sencillos_Entidad><CodigoInvente>INV1</CodigoInvente></Datos_Sencillos_Entidad></CatalogoEntidadesResult></CatalogoEntidadesResponse></Body></Envelope>'
        url,body,headers=request_spec('invente')
        sync(self.db,'invente',url,body,headers,fetcher=lambda *_:current)
        url,body,headers=request_spec('invente',asof='2020-12-31')
        with self.assertRaises(ValueError): sync(self.db,'invente',url,body,headers,'2020-12-31',fetcher=lambda *_:current)
        self.assertEqual(self.db.execute('SELECT COUNT(*) FROM official_snapshot').fetchone()[0],1)
        self.assertEqual(self.db.execute('SELECT status FROM official_attempt ORDER BY id').fetchall(), [('ok',),('error',)])

    def test_corporate_eligibility_and_unchanged_snapshots(self):
        self.assertEqual(classify_id('B44728491 EMPRESA'),('B44728491','corporate'))
        self.assertEqual(classify_id('P2807900B AYUNTAMIENTO'),('P2807900B','corporate'))
        self.assertEqual(classify_id('B12345678 BAD')[1],'invalid_checksum')
        self.assertEqual(classify_id('12345678Z PERSONA')[1],'individual')
        self.assertEqual(classify_id('X1234567L PERSONA')[1],'individual')
        self.assertEqual(classify_id('*** MASKED')[1],'unknown_or_masked')
        page={'content':[{'id':1,'idConvocatoria':2,'numeroConvocatoria':'3','beneficiario':'B44728491 EMPRESA'}, {'id':2,'idConvocatoria':2,'numeroConvocatoria':'3','beneficiario':'12345678Z PERSONA'}], 'number':0,'size':2,'totalElements':2,'last':True}
        url,body,headers=request_spec('grants',page_size=2)
        raw=json.dumps(page).encode()
        a=sync(self.db,'grants',url,body,headers,fetcher=lambda *_:raw)
        b=sync(self.db,'grants',url,body,headers,fetcher=lambda *_:raw)
        self.assertEqual(a,b)
        self.assertEqual(self.db.execute('SELECT COUNT(*) FROM official_snapshot').fetchone()[0],1)
        self.assertEqual(self.db.execute('SELECT COUNT(*) FROM official_attempt').fetchone()[0],2)
        self.assertEqual(self.db.execute('SELECT COUNT(*) FROM official_grant').fetchone()[0],1)
        self.assertEqual(json.loads(self.db.execute('SELECT coverage FROM official_snapshot').fetchone()[0])['excluded'],1)

    def test_filtered_page_rejects_other_nif(self):
        page={'content':[{'id':1,'idConvocatoria':2,'numeroConvocatoria':'3','beneficiario':'B99999999 OTHER'}], 'number':0,'size':2,'totalElements':1,'last':True}
        url,body,headers=request_spec('grants',page_size=2,nif='B44728491')
        with self.assertRaises(ValueError): sync(self.db,'grants',url,body,headers,fetcher=lambda *_:json.dumps(page).encode())
        self.assertEqual(self.db.execute('SELECT COUNT(*) FROM official_snapshot').fetchone()[0],0)

    def test_oci_finds_only_official_export_and_preserves_row(self):
        html=b'<a href="/servicios-buscador/buscar/expTab.htm?x=a&amp;nResultados=1">export</a>'
        self.assertTrue(oci_export_url(html).startswith('https://transparencia.gob.es/'))
        workbook=io.BytesIO()
        headers=['Nombre','Alto cargo','Ministerio','Fecha de cese','Empresa / Atividad autorizada','Fecha de autorización']
        sheet='<worksheet><row>' + ''.join(f'<c r="{chr(65+i)}1" t="inlineStr"><is><t>{value}</t></is></c>' for i,value in enumerate(headers)) + '</row><row><c r="A2" t="inlineStr"><is><t>Persona</t></is></c></row></worksheet>'
        with zipfile.ZipFile(workbook,'w') as z:z.writestr('xl/worksheets/sheet1.xml',sheet)
        outer=io.BytesIO()
        with zipfile.ZipFile(outer,'w') as z:z.writestr('records.xlsx',workbook.getvalue())
        rows,coverage=parse_oci(outer.getvalue());self.assertEqual(rows[1][0],'Persona');self.assertFalse(coverage['nif_available'])
        url,body,headers=request_spec('oci')
        sync(self.db,'oci',url,body,headers,fetcher=lambda u,*_: html if u==url else outer.getvalue())
        self.assertEqual(self.db.execute('SELECT COUNT(*) FROM official_oci').fetchone()[0],1)

if __name__ == '__main__': unittest.main()
