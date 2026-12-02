import sqlite3
import unittest
from pipeline import build_index as index
from pipeline.authority_stats import build, authority_key

class AuthorityStatsTest(unittest.TestCase):
    def test_homonymous_labels_remain_separate_and_instruments_do_not_mix(self):
        db=sqlite3.connect(':memory:');index.create_schema(db)
        db.executescript("""
          INSERT INTO meta VALUES ('source_record_policy','distinct_id_v1'),('source_record_migrated_at','fixture');
          INSERT INTO lut_organismo VALUES (1,'A','D','ORG','ORG','ORG'),(2,'B','D','ORG','ORG','ORG');
          INSERT INTO lut_instrumento VALUES (1,'Subvención','subvencion'),(2,'Garantía','garantia');
          INSERT INTO lut_persona VALUES (1,'N:B44728491','B44728491','Empresa A','EMPRESA A','SL'),(2,'N:G31878598','G31878598','Empresa B','EMPRESA B','SL');
          INSERT INTO beneficiario (id,persona_id,tipo_id) VALUES (1,1,1),(2,2,1);
          INSERT INTO concesion VALUES (1,NULL,1,'','2020-01-01',2020,1,1,100,1,NULL,1,1,1);
          INSERT INTO concesion VALUES (2,NULL,1,'','2020-01-02',2020,1,1,300,2,NULL,1,1,1);
          INSERT INTO concesion VALUES (3,NULL,2,'','2020-01-03',2020,2,1,900,1,NULL,1,1,2);
        """)
        db.execute('BEGIN');self.assertEqual(build(db),2);db.commit()
        rows=db.execute('SELECT organismo_id,importe_subvencion,importe_garantia,n_concesiones FROM authority_stats ORDER BY organismo_id').fetchall()
        self.assertEqual(rows,[(1,100,300,2),(2,900,0,1)])
        self.assertEqual(db.execute('SELECT organismo_id,beneficiario_id,importe FROM authority_top ORDER BY organismo_id').fetchall(),[(1,1,100),(2,2,900)])
        self.assertEqual(db.execute('SELECT source_key FROM authority_stats WHERE organismo_id=1').fetchone()[0],authority_key('A','D','ORG'))
        self.assertNotEqual(authority_key('A','D','ORG'),authority_key('B','D','ORG'))
        db.execute('UPDATE lut_organismo SET id=-id')
        db.execute('UPDATE lut_organismo SET id=CASE id WHEN -1 THEN 2 ELSE 1 END')
        db.execute('UPDATE concesion SET organismo_id=CASE organismo_id WHEN 1 THEN 2 ELSE 1 END')
        db.commit();db.execute('BEGIN');build(db);db.commit()
        self.assertEqual(db.execute('SELECT source_key FROM authority_stats WHERE organismo_id=2').fetchone()[0],authority_key('A','D','ORG'))
        db.close()

if __name__=='__main__':unittest.main()
