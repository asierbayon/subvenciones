import sqlite3
import unittest
from pipeline import build_index as index
from pipeline.alerts import build_concentracion
from pipeline.cases import materialize, case_key

class CasesTest(unittest.TestCase):
    def setUp(self):
        self.db=sqlite3.connect(':memory:')
        index.create_schema(self.db)
        self.db.executescript('''
          INSERT INTO meta VALUES ('source_record_policy','distinct_id_v1'),('detectors_stale','0'),('detector_generation','fixture');
          INSERT INTO lut_organismo VALUES (1,'A','D','ORG','ORG','ORG'),(2,'B','D','ORG','ORG','ORG');
          INSERT INTO lut_ccaa VALUES (1,'X'); INSERT INTO lut_sector VALUES (1,'Otros');
          INSERT INTO lut_tipo VALUES (1,'SL'); INSERT INTO lut_instrumento VALUES (1,'Subvención','subvencion');
          INSERT INTO lut_persona VALUES (1,'N:B44728491','B44728491','NOMBRE','NOMBRE','SL');
          INSERT INTO beneficiario (id,persona_id,tipo_id) VALUES (9,1,1);
          INSERT INTO convocatoria (id,codigo_bdns,mrr,organismo_id,fecha,anio,titulo,ccaa_id,sector_id) VALUES (1,'42',0,1,'2020-01-01',2020,'Call',1,1);
          INSERT INTO concesion VALUES (1,1,1,'A','2020-01-01',2020,1,1,100,1,NULL,1,1,9);
          INSERT INTO concesion VALUES (2,1,2,'B','2020-01-01',2020,1,1,200,1,NULL,1,1,9);
          INSERT INTO concesion VALUES (3,1,1,'C','2020-02-01',2020,1,1,300,1,NULL,1,1,9);
          CREATE TABLE alert_fraccion (id INTEGER,nif TEXT);
          CREATE TABLE alert_fraccion_item (alert_id INTEGER,concesion_id INTEGER);
          INSERT INTO alert_fraccion VALUES (1,'B44728491');
          INSERT INTO alert_fraccion_item VALUES (1,1),(1,2),(1,3);
          CREATE TABLE alert_outlier (id INTEGER,concesion_id INTEGER,nif TEXT);
          INSERT INTO alert_outlier VALUES (2,1,'B44728491');
        ''')
        self.db.execute('CREATE INDEX idx_con_beneficiario ON concesion(beneficiario_id, fecha DESC)')
        self.db.execute('CREATE INDEX idx_con_persona ON concesion(persona_id, fecha DESC)')
        self.db.commit()
    def tearDown(self): self.db.close()
    def test_exact_grants_do_not_merge_amounts_or_authorities(self):
        self.db.execute('BEGIN')
        self.assertEqual(materialize(self.db),2)
        self.db.commit()
        rows=self.db.execute('SELECT organismo_id,importe,n_concesiones,prioridad FROM case_record ORDER BY organismo_id').fetchall()
        self.assertEqual(rows,[(1,400,2,'contexto'),(2,200,1,'contexto')])
        first=case_key('grant','B44728491','A','D','ORG','2020')
        second=case_key('grant','B44728491','B','D','ORG','2020')
        self.assertEqual(self.db.execute('SELECT COUNT(*) FROM case_evidence WHERE case_key=?',(first,)).fetchone()[0],3)
        self.assertEqual(self.db.execute('SELECT COUNT(*) FROM case_grant WHERE case_key=?',(first,)).fetchone()[0],2)
        self.assertNotEqual(first,second)
    def test_standalone_legacy_contract_is_separate_and_contextual(self):
        self.db.executescript("""
          CREATE TABLE alert_contrato (id INTEGER PRIMARY KEY,nivel TEXT,nif TEXT,organismo_norm TEXT,
            organo_contrato TEXT,fecha_concesion_min TEXT,fecha_contrato TEXT,umbral_codigo TEXT,
            beneficiario_id INTEGER,nombre TEXT,importe_concesiones REAL);
          INSERT INTO alert_contrato VALUES (50,'menor_umbral','B44728491','ORG','Org contrato','2018-01-01','2021-01-01','obra',9,'NOMBRE',72000);
          CREATE TABLE legacy_minor_lineage (original_id INTEGER,restored_id INTEGER);
          INSERT INTO legacy_minor_lineage VALUES (4,50);
        """)
        self.db.execute('BEGIN'); self.assertEqual(materialize(self.db),3); self.db.commit()
        minor = self.db.execute("SELECT tipo,importe,fecha,fecha_fin,prioridad FROM case_record WHERE tipo='minor'").fetchone()
        self.assertEqual(minor,('minor',72000,'2018-01-01','2021-01-01','contexto'))
        self.assertEqual(self.db.execute("SELECT detector_id FROM case_evidence e JOIN case_record c ON c.key=e.case_key WHERE c.tipo='minor'").fetchone()[0],50)

    def test_procurement_leads_enter_verification_without_grant_or_amount(self):
        self.db.executescript("""
          CREATE TABLE placsp_meta(key TEXT PRIMARY KEY,value TEXT);
          INSERT INTO placsp_meta VALUES ('generado','v1'),('procurement_legacy_lead_source_generation','v1'),('procurement_legacy_lead_version','title-dir3-90d-v2'),('procurement_legacy_lead_revision','r1');
          CREATE TABLE procurement_legacy_lead(key TEXT PRIMARY KEY,dir3 TEXT,nif TEXT,titulo_norm TEXT,desde TEXT,hasta TEXT,n INTEGER);
          CREATE TABLE procurement_legacy_lead_item(lead_key TEXT,entrada_id TEXT);
          CREATE TABLE procurement_legacy_lead_window(window_key TEXT,lead_key TEXT);
          CREATE TABLE procurement_legacy_lead_window_item(window_key TEXT,entrada_id TEXT);
          INSERT INTO procurement_legacy_lead VALUES ('lead','A12345678','B44728491','servicio de limpieza semanal','2020-01-01','2020-02-01',3);
          INSERT INTO procurement_legacy_lead_item VALUES ('lead','a'),('lead','b'),('lead','c');
        """)
        self.db.execute('BEGIN'); self.assertEqual(materialize(self.db),3); self.db.commit()
        row=self.db.execute("SELECT key,tipo,beneficiario_id,importe,n_concesiones,prioridad,calidad FROM case_record WHERE tipo='procurement_lead'").fetchone()
        self.assertEqual(row[1:],('procurement_lead',9,None,0,'contexto','tipo_y_base_no_verificados'))
        self.assertEqual(self.db.execute('SELECT lead_key FROM case_procurement_lead WHERE case_key=?',(row[0],)).fetchone(),('lead',))
        self.assertEqual(self.db.execute("SELECT value FROM meta WHERE key='case_procurement_lead_revision'").fetchone(),('r1',))

    def test_programme_and_registry_sources_are_context_without_extra_priority(self):
        self.db.executescript('''CREATE TABLE programme_share(key TEXT PRIMARY KEY);
          CREATE TABLE programme_share_item(pattern_key TEXT,grant_id INTEGER);
          INSERT INTO programme_share VALUES ('p'); INSERT INTO programme_share_item VALUES ('p',1);
          CREATE TABLE registry_extinction_lead(grant_id INTEGER);
          INSERT INTO registry_extinction_lead VALUES (1);
          INSERT INTO meta VALUES ('programme_share_generation','fixture'),('programme_share_revision','p1'),
          ('registry_extinction_lead_detector_generation','fixture'),('registry_extinction_lead_revision','r1'),('registry_extinction_run_status','evaluated');''')
        self.db.execute('BEGIN'); materialize(self.db); self.db.commit()
        evidence=self.db.execute("SELECT detector FROM case_evidence WHERE concesion_id=1 AND detector IN ('programme_share','registry_extinction_lead') ORDER BY detector").fetchall()
        self.assertEqual(evidence,[('programme_share',),('registry_extinction_lead',)])
        self.assertEqual(self.db.execute("SELECT prioridad FROM case_record WHERE key=?",(case_key('grant','B44728491','A','D','ORG','2020'),)).fetchone(),('contexto',))

    def test_sanction_overlap_is_source_verification_and_stale_snapshot_not_used(self):
        self.db.executescript('''CREATE TABLE sanction_overlap(grant_id INTEGER);
          INSERT INTO sanction_overlap VALUES (1);
          CREATE TABLE official_attempt(id INTEGER,kind TEXT,status TEXT);
          INSERT INTO official_attempt VALUES (5,'sanctions','ok');
          INSERT INTO meta VALUES ('sanction_overlap_generation','fixture'),('sanction_overlap_revision','s1'),('sanction_overlap_source_marker','5'),('sanction_overlap_status','evaluated');''')
        self.db.execute('BEGIN'); materialize(self.db); self.db.commit()
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM case_evidence WHERE detector='sanction_overlap'").fetchone()[0],1)
        self.assertEqual(self.db.execute("SELECT familia FROM case_evidence WHERE detector='sanction_overlap'").fetchone(),('sanciones',))
        self.assertEqual(self.db.execute("SELECT calidad FROM case_record WHERE key=?",(case_key('grant','B44728491','A','D','ORG','2020'),)).fetchone(),('concesion_identificada_relacion_por_comprobar',))
        self.assertEqual(self.db.execute("SELECT prioridad FROM case_record WHERE key=?",(case_key('grant','B44728491','A','D','ORG','2020'),)).fetchone(),('contexto',))
        self.db.execute("INSERT INTO official_attempt VALUES (6,'sanctions','ok')"); self.db.commit()
        self.db.execute('BEGIN'); materialize(self.db); self.db.commit()
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM case_evidence WHERE detector='sanction_overlap'").fetchone()[0],0)

    def test_single_bidder_cases_preserve_context_and_source_revision(self):
        self.db.executescript('''CREATE TABLE placsp_meta(key TEXT PRIMARY KEY,value TEXT);
          INSERT INTO placsp_meta VALUES ('generado','v1'),('single_bidder_source_generation','v1'),('single_bidder_revision','b1');
          CREATE TABLE single_bidder_pattern(key TEXT,dir3 TEXT,nif TEXT,anio INTEGER);
          CREATE TABLE single_bidder_pattern_item(pattern_key TEXT,fecha TEXT,rol TEXT);
          INSERT INTO single_bidder_pattern VALUES ('pattern','A12345678','B44728491',2020);
          INSERT INTO single_bidder_pattern_item VALUES ('pattern','2020-02-01','target'),('pattern','2020-04-01','target'),('pattern','2020-01-01','peer');''')
        self.db.execute('BEGIN'); materialize(self.db); self.db.commit()
        row=self.db.execute("SELECT tipo,fecha,fecha_fin,importe,prioridad,calidad FROM case_record WHERE tipo='single_bidder'").fetchone()
        self.assertEqual(row,('single_bidder','2020-02-01','2020-04-01',None,'contexto','ofertas_y_pares_por_comprobar'))
        self.assertEqual(self.db.execute("SELECT value FROM meta WHERE key='case_single_bidder_revision'").fetchone(),('b1',))

    def test_cpv_contract_case_amount_is_separate_from_grants(self):
        self.db.executescript('''CREATE TABLE placsp_meta(key TEXT PRIMARY KEY,value TEXT);
          INSERT INTO placsp_meta VALUES ('generado','v1'),('procurement_pattern_source_generation','v1'),('procurement_pattern_revision','p1'),('procurement_pattern_version','minor-cpv-90d-v2');
          CREATE TABLE procurement_pattern(key TEXT,dir3 TEXT,nif TEXT,desde TEXT,hasta TEXT,importe_sin_iva REAL);
          CREATE TABLE procurement_pattern_item(pattern_key TEXT);
          CREATE TABLE procurement_pattern_window(window_key TEXT,pattern_key TEXT);
          CREATE TABLE procurement_pattern_window_item(window_key TEXT,entrada_id TEXT);
          INSERT INTO procurement_pattern VALUES ('pattern','A12345678','B44728491','2020-02-01','2020-04-01',25000);''')
        self.db.execute('BEGIN'); materialize(self.db); self.db.commit()
        self.assertEqual(self.db.execute("SELECT tipo,importe,n_concesiones,prioridad FROM case_record WHERE tipo='procurement_cpv'").fetchone(),('procurement_cpv',25000,0,'contexto'))
        self.assertEqual(self.db.execute("SELECT value FROM meta WHERE key='case_procurement_pattern_revision'").fetchone(),('p1',))

    def test_puerta_case_only_in_term_and_unambiguous_issuer(self):
        self.db.executescript("""
          DELETE FROM alert_fraccion_item; DELETE FROM alert_outlier;
          UPDATE lut_organismo SET organismo_norm='ORG1' WHERE id=1;
          CREATE TABLE alert_puerta (id INTEGER,nif TEXT,organismo_norm TEXT,mandato_desde TEXT,mandato_hasta TEXT);
          CREATE TABLE alert_puerta_item (alert_id INTEGER,clase TEXT,ref TEXT);
          INSERT INTO alert_puerta VALUES (8,'B44728491','ORG1','2019-01-01','2020-01-15');
          INSERT INTO alert_puerta_item VALUES (8,'ayuda','1'),(8,'ayuda','2'),(8,'ayuda','3');
        """)
        self.db.execute('BEGIN'); materialize(self.db); self.db.commit()
        self.assertEqual(self.db.execute("SELECT concesion_id FROM case_evidence WHERE detector='alert_puerta'").fetchall(),[(1,)])
        self.db.execute("UPDATE lut_organismo SET organismo_norm='ORG1' WHERE id=2"); self.db.commit()
        self.db.execute('BEGIN'); materialize(self.db); self.db.commit()
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM case_evidence WHERE detector='alert_puerta'").fetchone()[0],0)

    def test_recurrence_and_registry_use_member_grants(self):
        self.db.executescript("""
          CREATE TABLE alert_recurrente (id INTEGER,beneficiario_id INTEGER,nif TEXT,organismo_norm TEXT);
          CREATE TABLE alert_recurrente_anio (recurrente_id INTEGER,anio INTEGER);
          INSERT INTO alert_recurrente VALUES (11,9,'B44728491','ORG');
          INSERT INTO alert_recurrente_anio VALUES (11,2020);
          CREATE TABLE alert_borme_vinculo (id INTEGER,organismo_norm TEXT);
          CREATE TABLE alert_borme_vinculo_miembro (alert_id INTEGER,beneficiario_id INTEGER,nif TEXT);
          INSERT INTO alert_borme_vinculo VALUES (12,'ORG');
          INSERT INTO alert_borme_vinculo_miembro VALUES (12,9,'B44728491');
        """)
        self.db.execute('BEGIN'); materialize(self.db); self.db.commit()
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM case_evidence WHERE detector='alert_recurrente'").fetchone()[0],3)
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM case_evidence WHERE detector='alert_borme_vinculo'").fetchone()[0],3)
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM case_record WHERE prioridad != 'contexto'").fetchone()[0],0)

    def test_recurrence_years_and_case_grants_match_detector_population(self):
        self.db.executescript("""
          DELETE FROM alert_fraccion_item;
          DELETE FROM alert_outlier;
          DELETE FROM concesion;
          INSERT INTO concesion_alias VALUES (5,'Universidad A','UNIVERSIDAD A','N:B44728491'),
            (6,'Universitat B','UNIVERSITAT B','N:B44728491');
        """)
        # Alias 5 is in a year with qualifying grants. Alias 6 is in a year of its own.
        amounts = [250000] * 4 + [50000, 60000, 0, -10, None]
        years = [2018, 2019, 2020, 2021, 2020, 2022, 2020, 2020, 2020]
        self.db.executemany("""
          INSERT INTO concesion VALUES (?,1,1,'A',?,?,1,1,?,1,NULL,1,1,9)
        """, [(i, f'{year}-01-01', year, amount) for i, (year, amount) in enumerate(zip(years, amounts), 1)])
        build_concentracion(self.db)
        self.assertEqual(self.db.execute('SELECT n_anios,n,importe FROM alert_recurrente').fetchall(), [(4,4,1000000)])
        self.assertEqual(self.db.execute('SELECT anio FROM alert_recurrente_anio ORDER BY anio').fetchall(),
                         [(2018,), (2019,), (2020,), (2021,)])
        materialize(self.db)
        self.assertEqual(self.db.execute('SELECT concesion_id FROM case_grant ORDER BY concesion_id').fetchall(),
                         [(1,), (2,), (3,), (4,)])

    def test_independent_verified_facts_must_match_same_grant_and_authority(self):
        self.db.executescript("""
          CREATE TABLE case_verified_fact (grant_id INTEGER,nif TEXT,administracion TEXT,departamento TEXT,organo TEXT,kind TEXT,source_id TEXT,source_url TEXT,fecha TEXT,verified INTEGER,amount_basis TEXT,identity_basis TEXT,issuer_dir3 TEXT,contract_type TEXT,source_qualification TEXT,fecha_fin TEXT);
          INSERT INTO case_verified_fact VALUES
            (1,'B44728491','A','D','ORG','registral_extinction','BORME-ONE','https://www.boe.es/one','2019-12-31',0,'','borme_published_nif','','','extincion_sin_sucesion_confirmada',''),
            (3,'B44728491','A','D','ORG','procurement_noncompetitive_award','PLACSP-TWO','https://example.test/two','2020-01-03',1,'award_tax_exclusive_eur','dir3_official','A123','2','',''),
            (1,'B44728491','A','D','ORG','procurement_noncompetitive_award','PLACSP-WEAK','https://example.test/weak','2020-01-03',0,'award_tax_exclusive_eur','dir3_official','A123','2','','');
        """)
        self.db.execute('BEGIN'); materialize(self.db); self.db.commit()
        key=case_key('grant','B44728491','A','D','ORG','2020')
        self.assertEqual(self.db.execute('SELECT prioridad FROM case_record WHERE key=?',(key,)).fetchone()[0], 'normal')
        self.assertEqual(self.db.execute('SELECT COUNT(*) FROM case_qualified_fact WHERE case_key=?',(key,)).fetchone()[0],1)
        self.db.execute("UPDATE case_verified_fact SET verified=1 WHERE source_id='BORME-ONE'")
        self.db.commit(); self.db.execute('BEGIN'); materialize(self.db); self.db.commit()
        self.assertEqual(self.db.execute('SELECT prioridad FROM case_record WHERE key=?',(key,)).fetchone()[0], 'alta')

    def test_single_fact_seeds_case_and_bad_dates_never_qualify(self):
        self.db.executescript("""
          DELETE FROM alert_fraccion_item; DELETE FROM alert_outlier;
          CREATE TABLE case_verified_fact (grant_id INTEGER,nif TEXT,administracion TEXT,departamento TEXT,organo TEXT,kind TEXT,source_id TEXT,source_url TEXT,fecha TEXT,verified INTEGER,amount_basis TEXT,identity_basis TEXT,issuer_dir3 TEXT,contract_type TEXT,source_qualification TEXT,fecha_fin TEXT);
          INSERT INTO case_verified_fact VALUES (1,'B44728491','A','D','ORG','registral_extinction','BORME-ONE','https://www.boe.es/one','2019-12-31',1,'','borme_published_nif','','','extincion_sin_sucesion_confirmada','');
        """)
        self.db.execute('BEGIN'); self.assertEqual(materialize(self.db),1); self.db.commit()
        self.assertEqual(self.db.execute('SELECT prioridad FROM case_record').fetchone()[0],'alta')
        for invalid in ('', '2019-02-30', '2020-01-01', 'unknown'):
            self.db.execute('UPDATE case_verified_fact SET fecha=?',(invalid,)); self.db.commit()
            self.db.execute('BEGIN'); self.assertEqual(materialize(self.db),0); self.db.commit()

    def test_stale_data_fails_without_replacing_projection(self):
        self.db.execute('BEGIN'); materialize(self.db); self.db.commit()
        self.db.execute("UPDATE meta SET value='1' WHERE key='detectors_stale'"); self.db.commit()
        self.db.execute('BEGIN')
        with self.assertRaises(ValueError): materialize(self.db)
        self.db.rollback()
        self.assertEqual(self.db.execute('SELECT COUNT(*) FROM case_record').fetchone()[0],2)

if __name__ == '__main__': unittest.main()
