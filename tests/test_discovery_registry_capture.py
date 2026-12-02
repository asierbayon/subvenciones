import io
import json
import sqlite3
import unittest
from pipeline.borme import parse_document
from pipeline.discovery_registry_capture import capture
from tests import test_borme_recovery as fixture


class Response(io.BytesIO):
    status=200
    def geturl(self):return 'https://www.boe.es/diario_borme/xml.php?id=BORME-A-2020-1-01'


class DiscoveryRegistryCaptureTest(unittest.TestCase):
    def setUp(self):
        self.db=sqlite3.connect(':memory:')
        self.db.executescript('''CREATE TABLE meta(key TEXT PRIMARY KEY,value TEXT);
          INSERT INTO meta VALUES ('discovery_version','discovery-v2'),('discovery_case_at','v'),('case_projection_at','v'),('discovery_generation','g'),('detector_generation','g'),('detectors_stale','0'),('discovery_programme_revision','p'),('programme_share_revision','p'),('discovery_procurement_revision','l'),('discovery_borme_generation','b');
          CREATE TABLE placsp_meta(key TEXT,value TEXT);INSERT INTO placsp_meta VALUES ('procurement_legacy_lead_revision','l');
          CREATE TABLE borme_meta(clave TEXT,valor TEXT);INSERT INTO borme_meta VALUES ('generado_en','b');
          CREATE TABLE discovery_lead(kind TEXT,rank INTEGER,info_json TEXT);''')
        sheet=parse_document(fixture.XML)[0].registro_key
        self.db.execute('INSERT INTO discovery_lead VALUES (?,?,?)',('young',0,json.dumps({'dissolution_cve':'BORME-A-2020-1-01','registry_sheet':sheet})))
    def tearDown(self):self.db.close()
    def test_exact_article_retains_role_publication_and_hash(self):
        self.assertEqual(capture(self.db,lambda *args,**kwargs:Response(fixture.XML)),(1,1))
        event=self.db.execute('SELECT event_type,event_date,date_role,publication,length(sha256) FROM discovery_registry_match').fetchone()
        self.assertEqual(event,('extincion','2019-12-20','inscription','2020-01-01',64))
    def test_failed_new_scope_never_carries_old_match(self):
        capture(self.db,lambda *args,**kwargs:Response(fixture.XML))
        self.assertEqual(capture(self.db,lambda *args,**kwargs:Response(b'<bad/>')),(0,1))
        self.assertEqual(self.db.execute('SELECT outcome FROM discovery_registry_scope_doc WHERE scope_id=(SELECT MAX(rowid) FROM discovery_registry_scope)').fetchone(),('failed',))
        self.assertEqual(self.db.execute('SELECT COUNT(*) FROM discovery_registry_match WHERE scope_id=(SELECT MAX(rowid) FROM discovery_registry_scope)').fetchone()[0],0)
    def test_ambiguous_sheet_suffix_and_rectification_do_not_match(self):
        suffixed=fixture.XML.replace(b'H A 12345,',b'H A 12345,A,')
        self.assertEqual(capture(self.db,lambda *args,**kwargs:Response(suffixed)),(1,1))
        self.assertEqual(self.db.execute('SELECT outcome FROM discovery_registry_scope_doc').fetchone(),('unmatched',))
        rectified=fixture.XML.replace('Extinci\u00f3n.'.encode(), 'Rectificación. Extinción.'.encode())
        self.assertEqual(capture(self.db,lambda *args,**kwargs:Response(rectified)),(1,1))
        self.assertEqual(self.db.execute('SELECT COUNT(*) FROM discovery_registry_match').fetchone()[0],0)

    def test_combined_event_and_whitespace_inscription_remain_same_article(self):
        combined=fixture.XML.replace('Extinción.'.encode(),'Disolución. Voluntaria. Extinción.'.encode()).replace(b'(20.12.19)',b'( 20.12.19)')
        self.assertEqual(capture(self.db,lambda *args,**kwargs:Response(combined)),(1,1))
        self.assertEqual(self.db.execute('SELECT event_type,event_date,date_role,publication FROM discovery_registry_match').fetchone(),('extincion+voluntaria','2019-12-20','inscription','2020-01-01'))
    def test_invalid_publication_and_future_inscription_are_not_evidence(self):
        invalid=fixture.XML.replace(b'20200101',b'20200231')
        self.assertEqual(capture(self.db,lambda *args,**kwargs:Response(invalid)),(0,1))
        future=fixture.XML.replace(b'(20.12.19)',b'(20.12.20)')
        self.assertEqual(capture(self.db,lambda *args,**kwargs:Response(future)),(1,1))
        self.assertEqual(self.db.execute('SELECT COUNT(*) FROM discovery_registry_match').fetchone()[0],0)


if __name__=='__main__':unittest.main()
