import sqlite3
import unittest
from pipeline.sanction_overlap import materialize


class SanctionOverlapTest(unittest.TestCase):
    def setUp(self):
        self.db=sqlite3.connect(':memory:')
        self.db.executescript('''CREATE TABLE meta(key TEXT PRIMARY KEY,value TEXT);
          INSERT INTO meta VALUES ('source_record_policy','distinct_id_v1'),('detectors_stale','0'),('detector_generation','g');
          CREATE TABLE official_attempt(id INTEGER,kind TEXT,request_url TEXT,request_body TEXT,requested_asof TEXT,status TEXT,snapshot_id INTEGER);
          CREATE TABLE official_snapshot(id INTEGER,sha256 TEXT);
          CREATE TABLE official_sanction(snapshot_id INTEGER,fingerprint TEXT,nif TEXT,call_number TEXT,issued TEXT,start_date TEXT,end_date TEXT);
          CREATE TABLE lut_persona(id INTEGER,nif TEXT); INSERT INTO lut_persona VALUES (1,'B44728491');
          CREATE TABLE lut_instrumento(id INTEGER,slug TEXT); INSERT INTO lut_instrumento VALUES (1,'subvencion'),(2,'garantia');
          CREATE TABLE convocatoria(id INTEGER,codigo_bdns TEXT); INSERT INTO convocatoria VALUES (1,'42'),(2,'99');
          CREATE TABLE concesion(id INTEGER,persona_id INTEGER,fecha TEXT,instrumento_id INTEGER,id_convocatoria INTEGER);
          CREATE INDEX idx_con_persona ON concesion(persona_id,fecha);
          INSERT INTO concesion VALUES (1,1,'2020-06-01',1,1),(2,1,'2019-01-01',1,1),(3,1,'2020-06-01',1,2),(4,1,'2020-06-01',2,1);
          INSERT INTO official_snapshot VALUES (1,'sha-a'),(2,'sha-b');
          INSERT INTO official_sanction VALUES (1,'fact-a','B44728491','42','2019-12-31','2020-01-01','2020-12-31'),
          (2,'fact-b','B44728491','42','2021-12-31','2022-01-01','2022-12-31');
          INSERT INTO official_attempt VALUES (1,'sanctions','scope','','','ok',1);''')
    def tearDown(self): self.db.close()
    def test_interval_and_call_scope_without_eligibility_claim(self):
        self.assertEqual(materialize(self.db),2)
        self.assertEqual(self.db.execute('SELECT grant_id,scope_relation FROM sanction_overlap ORDER BY grant_id').fetchall(),[(1,'misma_convocatoria'),(3,'otra_o_desconocida')])
    def test_latest_success_including_reused_snapshot(self):
        self.db.execute("INSERT INTO official_attempt VALUES (2,'sanctions','scope','','','ok',2)")
        self.assertEqual(materialize(self.db),0)
        self.db.execute("INSERT INTO official_attempt VALUES (3,'sanctions','scope','','','ok',1)")
        self.assertEqual(materialize(self.db),2)
    def test_missing_snapshot_is_unavailable(self):
        self.db.execute('DELETE FROM official_attempt')
        self.assertIsNone(materialize(self.db))
        self.assertEqual(self.db.execute("SELECT value FROM meta WHERE key='sanction_overlap_status'").fetchone(),('unavailable',))


if __name__ == '__main__': unittest.main()
