import sqlite3
import unittest
from pipeline.discovery import informative_title, materialize, routine_title, specific_object, expected_scheme


class DiscoveryTest(unittest.TestCase):
    def setUp(self):
        self.db=sqlite3.connect(':memory:')
        self.db.executescript('''CREATE TABLE meta(key TEXT PRIMARY KEY,value TEXT);
          INSERT INTO meta VALUES ('source_record_policy','distinct_id_v1'),('detectors_stale','0'),('detector_generation','g'),('case_detector_generation','g'),('case_projection_version','authority-year-case-v3'),('case_projection_at','c'),('programme_share_generation','g'),('programme_share_revision','p'),('case_programme_share_revision','p'),('case_procurement_lead_revision','l');
          CREATE TABLE placsp_meta(key TEXT PRIMARY KEY,value TEXT);
          INSERT INTO placsp_meta VALUES ('generado','x'),('procurement_legacy_lead_source_generation','x'),('procurement_legacy_lead_version','title-dir3-90d-v2'),('procurement_legacy_lead_revision','l');
          CREATE TABLE borme_meta(clave TEXT,valor TEXT); INSERT INTO borme_meta VALUES ('generado_en','b');
          CREATE TABLE case_grant(case_key TEXT,concesion_id INTEGER);
          CREATE TABLE case_record(key TEXT,nombre TEXT,organismo TEXT,nif TEXT,organismo_id INTEGER);
          CREATE TABLE case_procurement_lead(case_key TEXT,lead_key TEXT);
          CREATE TABLE procurement_legacy_lead(key TEXT,nif TEXT,dir3 TEXT,titulo_norm TEXT);
          CREATE TABLE procurement_legacy_lead_window(window_key TEXT,lead_key TEXT,desde TEXT,hasta TEXT,n INTEGER);
          CREATE TABLE procurement_legacy_lead_window_item(window_key TEXT,entrada_id TEXT);
          CREATE TABLE procurement_legacy_lead_item(lead_key TEXT,entrada_id TEXT,fecha TEXT,titulo TEXT,url TEXT,fecha_tipo TEXT);
          CREATE TABLE programme_share(key TEXT,call_id INTEGER,nif TEXT,beneficiario_id INTEGER,anio_anterior INTEGER,anio_actual INTEGER,importe_anterior REAL,importe_actual REAL,total_anterior REAL,total_actual REAL,cuota_anterior REAL,cuota_actual REAL);
          CREATE TABLE programme_share_item(pattern_key TEXT,grant_id INTEGER);
          CREATE TABLE beneficiario(id INTEGER,persona_id INTEGER); CREATE TABLE lut_persona(id INTEGER,nif TEXT);
          CREATE TABLE lut_instrumento(id INTEGER,slug TEXT); INSERT INTO lut_instrumento VALUES (1,'subvencion');
          CREATE TABLE concesion(id INTEGER,id_convocatoria INTEGER,anio INTEGER,beneficiario_id INTEGER,importe REAL,instrumento_id INTEGER,fecha TEXT);
          CREATE INDEX idx_con_conv ON concesion(id_convocatoria,fecha);
          CREATE TABLE borme_empresa(beneficiario_id INTEGER,nif TEXT,confianza TEXT,n_candidatas INTEGER,registro_key TEXT,fecha_constitucion TEXT,fuente_const TEXT,fecha_disolucion TEXT,fuente_dis TEXT,cierre TEXT);
          CREATE TABLE alert_borme_sociedad(id INTEGER,regla TEXT,nif TEXT); CREATE TABLE alert_borme_sociedad_item(alert_id INTEGER,concesion_id INTEGER);
          CREATE TABLE convocatoria(id INTEGER,titulo TEXT,codigo_bdns TEXT);
          INSERT INTO case_record VALUES ('p','Empresa útil','Organismo','B44728491',1),('old','Empresa útil','Organismo','B44728491',1),('new','Empresa útil','Organismo','B44728491',1);
          INSERT INTO case_procurement_lead VALUES ('p','lead'); INSERT INTO procurement_legacy_lead VALUES ('lead','B44728491','A12345678','servicio conserjeria edificio escolar');
          INSERT INTO procurement_legacy_lead_window VALUES ('w','lead','2020-01-01','2020-01-10',3);
          INSERT INTO procurement_legacy_lead_window_item VALUES ('w','a'),('w','b'),('w','c');
          INSERT INTO procurement_legacy_lead_item VALUES ('lead','a','2020-01-01','Servicio conserjería edificio escolar','https://example.org/a','adjudicacion'),('lead','b','2020-01-02','Servicio conserjería edificio escolar','https://example.org/b','publicacion'),('lead','c','2020-01-10','Servicio conserjería edificio escolar','https://example.org/c','publicacion');
          INSERT INTO lut_persona VALUES (1,'B44728491'),(2,'B98932379'),(3,'A58818501');
          INSERT INTO beneficiario VALUES (1,1),(2,2),(3,3);
          INSERT INTO concesion VALUES (1,10,2020,1,10000,1,'2020-01-01'),(2,10,2020,2,45000,1,'2020-01-01'),(3,10,2020,3,45000,1,'2020-01-01'),
            (4,10,2021,1,60000,1,'2021-01-01'),(5,10,2021,2,20000,1,'2021-01-01'),(6,10,2021,3,20000,1,'2021-01-01');
          INSERT INTO programme_share VALUES ('share',10,'B44728491',1,2020,2021,10000,60000,100000,100000,.1,.6);
          INSERT INTO programme_share_item VALUES ('share',1),('share',4);
          INSERT INTO case_grant VALUES ('old',1),('new',4);''')
    def tearDown(self): self.db.close()
    def test_distinct_evidence_and_growth_with_two_year_links(self):
        self.assertEqual(materialize(self.db),2)
        self.assertEqual(self.db.execute('SELECT kind,case_key,other_case_key FROM discovery_lead ORDER BY rank').fetchall(),[('programme','new','old'),('procurement','p','')])
    def test_pool_collapse_and_generic_title_are_excluded(self):
        self.db.execute('UPDATE programme_share SET total_actual=40000')
        self.db.execute("UPDATE procurement_legacy_lead_item SET titulo='Cuota fija mensual'")
        self.assertEqual(materialize(self.db),0)
    def test_title_alone_is_not_an_identity(self):
        self.assertFalse(informative_title('Aurea Energia SL B65552432','Aurea Energia'))
        self.assertFalse(informative_title('Facturación de copias','Empresa útil'))
        self.assertTrue(informative_title('Conserjería edificio escolar','Empresa útil'))
        self.assertTrue(routine_title('Consumo de Aquaservice 20 litros'))
        self.assertTrue(routine_title('Material reprografía según recibos'))
        self.assertTrue(routine_title('Suministro de gas natural en instalaciones deportivas municipales'))
        self.assertFalse(specific_object('Suministro de gas natural en instalaciones deportivas municipales'))
        self.assertTrue(specific_object('Reparación de la tubería de agua potable en la calle del Sol'))
        self.assertFalse(routine_title('Reparación de la tubería de agua potable en la calle del Sol'))
        self.assertFalse(specific_object('Material reprografía según recibos'))
        self.assertTrue(specific_object('Trabajos de adaptación climática de edificio escolar'))
        self.assertTrue(expected_scheme('Fomento de la contratación indefinida'))
        self.assertTrue(expected_scheme('Ayudas extraordinarias COVID'))
        self.assertFalse(expected_scheme('Servicio de inspección laboral'))

    def test_two_registry_dates_can_qualify_without_large_award(self):
        self.db.execute("INSERT INTO borme_empresa VALUES (1,'B44728491','alta',1,'HOJA','2019-12-01','BORME-A-2019-1','2020-12-01','BORME-A-2020-2','voluntaria')")
        self.db.execute("INSERT INTO convocatoria VALUES (10,'Ayuda a nuevas empresas','42')")
        self.assertEqual(materialize(self.db),3)
        import json
        row=self.db.execute("SELECT info_json FROM discovery_lead WHERE kind='young'").fetchone()
        info=json.loads(row[0]);self.assertEqual(info['grant_amount'],10000)
        self.assertEqual(info['dissolution_cve'],'BORME-A-2020-2')
        self.assertEqual(info['identity'],'name_match_unverified')
        self.assertTrue(info['expected_scheme_terms'])
        self.assertEqual([r[0] for r in self.db.execute('SELECT kind FROM discovery_lead ORDER BY rank LIMIT 3')],['programme','procurement','young'])

    def test_merger_is_not_scored_as_dissolution(self):
        self.db.execute("INSERT INTO borme_empresa VALUES (1,'B44728491','alta',1,'HOJA','2019-12-01','BORME-A-2019-1','2020-12-01','BORME-A-2020-2','fusion')")
        materialize(self.db)
        import json
        info=json.loads(self.db.execute("SELECT info_json FROM discovery_lead WHERE kind='young'").fetchone()[0])
        self.assertEqual(info['dissolution_cve'],'')

    def test_established_company_uses_attributed_grant_and_recorded_event(self):
        self.db.execute("INSERT INTO borme_empresa VALUES (1,'B44728491','alta',1,'HOJA','2010-01-01','BORME-A-2010-1','2020-02-01','BORME-A-2020-2','voluntaria')")
        self.db.execute("INSERT INTO alert_borme_sociedad VALUES (1,'disuelta_pronto','B44728491')")
        self.db.execute('INSERT INTO alert_borme_sociedad_item VALUES (1,1)')
        materialize(self.db)
        import json
        rows=self.db.execute("SELECT info_json FROM discovery_lead WHERE kind='young'").fetchall()
        self.assertEqual(len(rows),1)
        info=json.loads(rows[0][0]);self.assertEqual((info['grant_id'],info['dissolution_date']),(1,'2020-02-01'))
        self.assertEqual(info['identity'],'name_match_unverified')

    def test_source_generation_mismatch_fails_closed(self):
        self.db.execute("UPDATE meta SET value='different' WHERE key='programme_share_generation'")
        with self.assertRaises(ValueError): materialize(self.db)

    def test_featured_registry_requires_current_same_act_source(self):
        self.db.execute("INSERT INTO borme_empresa VALUES (1,'B44728491','alta',1,'HOJA','2019-12-01','BORME-A-2019-1','2020-12-01','BORME-A-2020-2','voluntaria')")
        self.db.executescript('''CREATE TABLE discovery_registry_scope(case_at TEXT);INSERT INTO discovery_registry_scope VALUES ('c');
          CREATE TABLE discovery_registry_scope_doc(scope_id INTEGER,cve TEXT,registry_sheet TEXT,outcome TEXT,sha256 TEXT);
          CREATE TABLE discovery_registry_match(scope_id INTEGER,cve TEXT,registry_sheet TEXT,anuncio TEXT,sha256 TEXT,event_date TEXT,date_role TEXT,publication TEXT,event_type TEXT,source_url TEXT,retrieved_at TEXT);
          CREATE TABLE discovery_registry_snapshot(cve TEXT,sha256 TEXT);CREATE TABLE discovery_registry_attempt(scope_id INTEGER);
          INSERT INTO discovery_registry_scope_doc VALUES (1,'BORME-A-2020-2','HOJA','matched','hash');
          INSERT INTO discovery_registry_match VALUES (1,'BORME-A-2020-2','HOJA','123','hash','2020-01-31','inscription','2020-02-08','voluntaria','https://www.boe.es/x','retrieved');''')
        materialize(self.db)
        import json
        info=json.loads(self.db.execute("SELECT info_json FROM discovery_lead WHERE kind='young'").fetchone()[0])
        self.assertTrue(info['same_act_supported'])
        self.assertTrue(info['editorial_ranking']['featured_band'])
        self.assertEqual((info['source_event_date'],info['source_date_role'],info['source_publication_date']),('2020-01-31','inscription','2020-02-08'))
        self.db.execute("INSERT INTO discovery_registry_scope VALUES ('c')")
        self.db.execute("INSERT INTO discovery_registry_scope_doc VALUES (2,'BORME-A-2020-2','HOJA','failed','')")
        materialize(self.db)
        info=json.loads(self.db.execute("SELECT info_json FROM discovery_lead WHERE kind='young'").fetchone()[0])
        self.assertFalse(info['same_act_supported'])
        self.assertFalse(info['editorial_ranking']['featured_band'])

    def test_incomplete_capture_cannot_publish(self):
        self.db.executescript('''CREATE TABLE discovery_registry_scope(case_at TEXT);INSERT INTO discovery_registry_scope VALUES ('c');
          CREATE TABLE discovery_registry_scope_doc(scope_id INTEGER,outcome TEXT);INSERT INTO discovery_registry_scope_doc VALUES (1,'pending');
          CREATE TABLE discovery_registry_match(scope_id INTEGER);CREATE TABLE discovery_registry_snapshot(cve TEXT);CREATE TABLE discovery_registry_attempt(scope_id INTEGER);''')
        with self.assertRaisesRegex(ValueError,'still pending'):materialize(self.db)


if __name__=='__main__': unittest.main()
