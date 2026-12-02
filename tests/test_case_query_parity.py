import unittest
from pipeline.cases import SOURCES, materialize
from tests import test_cases as case_fixture


class CaseQueryParityTest(unittest.TestCase):
    def setUp(self):
        self.fixture=case_fixture.CasesTest('test_exact_grants_do_not_merge_amounts_or_authorities')
        self.fixture.setUp(); self.db=self.fixture.db
        self.db.executescript('''CREATE TABLE alert_borme_sociedad(id INTEGER,nif TEXT);
          CREATE TABLE alert_borme_sociedad_item(alert_id INTEGER,concesion_id INTEGER);
          INSERT INTO alert_borme_sociedad VALUES(10,'B44728491'),(11,'B98932379');
          INSERT INTO alert_borme_sociedad_item VALUES(10,1),(10,3),(11,1);
          CREATE TABLE alert_vinculo(id INTEGER,nif TEXT);
          CREATE TABLE alert_vinculo_item(alert_id INTEGER,concesion_id INTEGER);
          INSERT INTO alert_vinculo VALUES(20,'B44728491'),(21,'B98932379');
          INSERT INTO alert_vinculo_item VALUES(20,1),(20,3),(21,1);
          UPDATE lut_organismo SET organismo_norm='ORG1' WHERE id=1;
          CREATE TABLE alert_puerta(id INTEGER,nif TEXT,organismo_norm TEXT,mandato_desde TEXT,mandato_hasta TEXT);
          CREATE TABLE alert_puerta_item(alert_id INTEGER,clase TEXT,ref TEXT);
          INSERT INTO alert_puerta VALUES(30,'B44728491','ORG1','2019-01-01','2020-01-15');
          INSERT INTO alert_puerta_item VALUES(30,'ayuda','1'),(30,'ayuda','01'),(30,'ayuda','3'),(30,'contrato','1');''')
    def tearDown(self): self.fixture.tearDown()
    def test_old_and_indexed_selectors_return_identical_evidence(self):
        old={
          'importe':"SELECT DISTINCT c.id,'importe','alert_fraccion',a.id FROM alert_fraccion a JOIN alert_fraccion_item i ON i.alert_id=a.id JOIN concesiones c ON c.id=i.concesion_id AND c.nif=a.nif WHERE c.nif!=''",
          'estadistica':"SELECT DISTINCT c.id,'estadistica','alert_outlier',a.id FROM alert_outlier a JOIN concesiones c ON c.id=a.concesion_id AND c.nif=a.nif WHERE c.nif!=''",
          'sociedad':"SELECT DISTINCT c.id,'registro','alert_borme_sociedad',a.id FROM alert_borme_sociedad a JOIN alert_borme_sociedad_item i ON i.alert_id=a.id JOIN concesiones c ON c.id=i.concesion_id AND c.nif=a.nif WHERE c.nif!=''",
          'politica':"SELECT DISTINCT c.id,'registro','alert_vinculo',a.id FROM alert_vinculo a JOIN alert_vinculo_item i ON i.alert_id=a.id JOIN concesiones c ON c.id=i.concesion_id AND c.nif=a.nif WHERE c.nif!=''",
          'trayectoria':"SELECT DISTINCT c.id,'registro','alert_puerta',a.id FROM alert_puerta a JOIN alert_puerta_item i ON i.alert_id=a.id AND i.clase='ayuda' JOIN concesiones c ON c.id=CAST(i.ref AS INTEGER) AND CAST(c.id AS TEXT)=i.ref AND c.nif=a.nif AND c.organismo_norm=a.organismo_norm AND c.fecha BETWEEN a.mandato_desde AND a.mandato_hasta WHERE c.nif!='' AND (SELECT COUNT(*) FROM lut_organismo o WHERE o.organismo_norm=c.organismo_norm)=1",
        }
        for label,sql in old.items():
            with self.subTest(label=label):
                self.assertEqual(set(self.db.execute(sql)),set(self.db.execute(SOURCES[label][2])))

    def test_unique_grant_stage_matches_view_for_aliases_and_names(self):
        self.db.execute("INSERT INTO concesion_alias VALUES (1,'Alias antiguo','ALIAS ANTIGUO','N:B44728491')")
        materialize(self.db)
        old='''SELECT DISTINCT c.id,c.nif,c.beneficiario_id,COALESCE(b.nombre,c.beneficiario_nombre),raw.organismo_id,c.organismo,
          c.administracion,c.departamento,c.organo,COALESCE(c.fecha,''),c.importe,
          faro_case_key('grant',c.nif,c.administracion,c.departamento,c.organo,
          CASE WHEN c.fecha IS NULL OR c.fecha='' OR (c.administracion='' AND c.departamento='' AND c.organo='')
            THEN 'unknown:'||c.id ELSE substr(c.fecha,1,4) END)
          FROM case_source s JOIN concesiones c ON c.id=s.grant_id JOIN concesion raw ON raw.id=c.id
          LEFT JOIN beneficiarios b ON b.id=c.beneficiario_id WHERE faro_corporate_id(c.nif)=1'''
        self.assertEqual(set(self.db.execute(old)),set(self.db.execute('SELECT * FROM case_grant_stage')))


if __name__=='__main__': unittest.main()
