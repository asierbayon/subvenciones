import sqlite3
import unittest
from pipeline.registry_extinction_leads import materialize


class RegistryExtinctionLeadsTest(unittest.TestCase):
    def setUp(self):
        self.db=sqlite3.connect(':memory:')
        self.db.executescript('''CREATE TABLE meta(key TEXT PRIMARY KEY,value TEXT);
          INSERT INTO meta VALUES ('source_record_policy','distinct_id_v1'),('detectors_stale','0'),('detector_generation','g1');
          CREATE TABLE lut_persona(id INTEGER,nif TEXT); CREATE INDEX persona_nif ON lut_persona(nif);
          CREATE TABLE concesion(id INTEGER,persona_id INTEGER,fecha TEXT,instrumento_id INTEGER,beneficiario_id INTEGER);
          CREATE INDEX idx_con_persona ON concesion(persona_id,fecha);
          CREATE INDEX idx_con_beneficiario ON concesion(beneficiario_id,fecha);
          CREATE TABLE lut_instrumento(id INTEGER,slug TEXT);
          INSERT INTO lut_persona VALUES (1,'B44728491'),(2,'12345678Z');
          INSERT INTO lut_instrumento VALUES (1,'subvencion'),(2,'garantia');
          INSERT INTO concesion VALUES (1,1,'2020-02-01',1,1),(2,1,'2020-01-01',1,1),(3,1,'2020-02-30',1,1),(4,1,'2020-03-01',2,1),(5,2,'2020-03-01',1,2);''')
        self.borme=sqlite3.connect(':memory:')
        self.borme.executescript('''CREATE TABLE acto(nif TEXT,registro_key TEXT,cve TEXT,anuncio TEXT,fecha TEXT,fecha_disolucion TEXT,cierre TEXT,nombre TEXT);
          INSERT INTO acto VALUES ('B44728491','registry','BORME-A-2020-1','123','2020-01-01','2019-12-20','extincion','Sociedad'),
          ('B44728491','registry','BORME-A-2020-2','124','2020-01-01',NULL,'fusion','Sociedad'),
          ('','registry','BORME-A-2020-3','125','2020-01-01',NULL,'extincion','Sociedad'),
          ('12345678Z','registry','BORME-A-2020-4','126','2020-01-01',NULL,'extincion','Persona');''')

    def tearDown(self): self.db.close(); self.borme.close()
    def test_exact_nif_after_publication_and_not_fusion_or_guarantees(self):
        self.assertEqual(materialize(self.db,self.borme),1)
        self.assertEqual(self.db.execute('SELECT grant_id,cve,fecha_publicacion FROM registry_extinction_lead').fetchall(),[(1,'BORME-A-2020-1','2020-01-01')])
        self.assertEqual(self.db.execute("SELECT value FROM meta WHERE key='registry_extinction_lead_detector_generation'").fetchone(),('g1',))

    def test_stale_index_is_rejected(self):
        self.db.execute("UPDATE meta SET value='1' WHERE key='detectors_stale'")
        with self.assertRaises(ValueError): materialize(self.db,self.borme)

    def test_compacted_registry_reports_unavailable(self):
        self.borme.execute('DROP TABLE acto')
        self.assertIsNone(materialize(self.db,self.borme))
        self.assertEqual(self.db.execute("SELECT value FROM meta WHERE key='registry_extinction_run_status'").fetchone(),('unavailable_raw_acts',))

    def test_only_latest_bounded_scope_and_hash_is_used(self):
        self.borme.execute('DROP TABLE acto')
        self.db.executescript('''CREATE TABLE borme_recovery_scope(created_at TEXT); INSERT INTO borme_recovery_scope VALUES ('a');
          CREATE TABLE borme_recovery_scope_doc(scope_id INTEGER,cve TEXT,beneficiario_id INTEGER,registro_key TEXT,expected_nif TEXT,outcome TEXT,sha256 TEXT);
          CREATE TABLE borme_recovery_match(cve TEXT,sha256 TEXT,beneficiario_id INTEGER,registro_key TEXT,anuncio TEXT,nif_co_mencionado TEXT,nombre_acto TEXT,fecha_publicacion TEXT,fecha_parser TEXT);
          INSERT INTO borme_recovery_scope_doc VALUES (1,'BORME-A-2020-1',1,'reg','B44728491','matched','a');
          INSERT INTO borme_recovery_match VALUES ('BORME-A-2020-1','a',1,'reg','123','B44728491','Empresa','2020-01-01',NULL);''')
        self.assertEqual(materialize(self.db,self.borme),1)
        self.db.execute("INSERT INTO borme_recovery_scope VALUES ('b')")
        self.db.execute("INSERT INTO borme_recovery_scope_doc VALUES (2,'BORME-A-2020-1',1,'reg','B44728491','unmatched','b')")
        self.assertEqual(materialize(self.db,self.borme),0)
        self.assertEqual(self.db.execute('SELECT COUNT(*) FROM registry_extinction_lead').fetchone()[0],0)
        self.db.execute("UPDATE borme_recovery_scope_doc SET outcome='failed' WHERE scope_id=2")
        self.assertEqual(materialize(self.db,self.borme),0)
        self.assertEqual(self.db.execute("SELECT value FROM meta WHERE key='registry_extinction_run_status'").fetchone(),('bounded_partial',))


if __name__ == '__main__': unittest.main()
