import csv
import gzip
import sqlite3
import tempfile
import unittest
from unittest.mock import patch
from pathlib import Path
from pipeline import build_index as index
from pipeline.source_records import restore

class SourceRecordsTest(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(':memory:')
        index.create_schema(self.db)
        self.db.executescript('''
          INSERT INTO lut_organismo VALUES (1,'ADMIN','DEP','ORG','ORG','ORG');
          INSERT INTO lut_ccaa VALUES (1,'X'); INSERT INTO lut_sector VALUES (1,'Otros');
          INSERT INTO lut_tipo VALUES (1,'Sociedad limitada');
          INSERT INTO lut_instrumento VALUES (1,'Subvención','subvencion');
          INSERT INTO lut_persona VALUES (1,'N:B12345678','B12345678','OLD','OLD','Sociedad limitada');
          INSERT INTO convocatoria (id, codigo_bdns, mrr, organismo_id, fecha, anio, titulo, ccaa_id, sector_id) VALUES (1,'42',0,1,'2020-01-01',2020,'Call',1,1);
          INSERT INTO beneficiario (id, persona_id, tipo_id) VALUES (9,1,1);
          INSERT INTO concesion VALUES (1,1,1,'APP1','2020-01-01',2020,1,1,100,1,NULL,1,1,9);
          INSERT INTO concesion VALUES (2,1,1,'APP2','2020-01-01',2020,1,1,100,1,NULL,1,1,9);
          INSERT INTO concesion VALUES (3,1,1,'APP3','2020-01-02',2020,1,1,200,1,NULL,1,1,9);
          INSERT INTO concesion_dup VALUES (2,1);
        ''')
        self.tmp = tempfile.TemporaryDirectory()
        self.raw = Path(self.tmp.name)
        def row(id, name, amount, day, application, batch):
            return [str(id),'1','ADMIN','DEP','ORG','Call','',application,day,'B12345678 '+name,str(amount),'Subvención','','','',batch,'0']
        entries = [row(1,'ALFA',100,'01/01/2020','APP1','a'),row(2,'ALFA',100,'01/01/2020','APP2','a'),row(3,'BETA',200,'02/01/2020','APP3','a'),row(1,'ALFA',100,'01/01/2020','APP1','b')]
        for name, rows in [('juridicas_1.csv.gz',entries),('juridicas_2.csv.gz',[])]:
            with gzip.open(self.raw / name,'wt',encoding='utf8',newline='') as f:
                csv.writer(f).writerows(rows)
        self.db.commit()

    def tearDown(self):
        self.db.close()
        self.tmp.cleanup()

    def test_distinct_ids_and_aliases_and_audit(self):
        self.db.execute('BEGIN IMMEDIATE')
        restore(self.db, self.raw)
        index.write_meta(self.db)
        self.db.commit()
        self.assertEqual(self.db.execute('SELECT COUNT(*), SUM(importe) FROM concesiones').fetchone(),(3,400))
        self.assertEqual(self.db.execute('SELECT n_concesiones,importe_total FROM beneficiario').fetchone(),(3,400))
        self.assertEqual(self.db.execute('SELECT nombre FROM beneficiarios').fetchone()[0], 'ALFA')
        self.assertEqual(self.db.execute('SELECT beneficiario_nombre,canon_id,es_duplicado FROM concesiones WHERE id=2').fetchone(),('ALFA',2,0))
        self.assertEqual(self.db.execute('SELECT COUNT(*) FROM concesion_observacion').fetchone()[0],4)
        self.assertEqual(self.db.execute('SELECT COUNT(*) FROM concesion_observacion_conflicto').fetchone()[0],0)
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM ben_fts WHERE ben_fts MATCH 'BETA'").fetchone()[0],1)
        self.assertEqual(self.db.execute('SELECT nombre,n_concesiones FROM beneficiario_alias ORDER BY nombre').fetchall(), [('ALFA',2),('BETA',1)])

    def test_conflicting_same_id_is_auditable_and_alias_is_searchable(self):
        path = self.raw / 'juridicas_1.csv.gz'
        with gzip.open(path, 'rt', encoding='utf8', newline='') as f:
            rows = list(csv.reader(f))
        rows[0][9] = 'B12345678 OMEGA'
        with gzip.open(path, 'wt', encoding='utf8', newline='') as f:
            csv.writer(f).writerows(rows)
        self.db.execute('BEGIN IMMEDIATE')
        restore(self.db, self.raw)
        self.db.commit()
        self.assertEqual(self.db.execute('SELECT concesion_id,versiones FROM concesion_observacion_conflicto').fetchall(), [(1,2)])
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM ben_fts WHERE ben_fts MATCH 'OMEGA'").fetchone()[0],1)
        self.assertEqual(self.db.execute("SELECT n_concesiones FROM beneficiario_alias WHERE nombre='OMEGA'").fetchone()[0],1)
        self.assertEqual(self.db.execute('SELECT COUNT(*) FROM concesiones').fetchone()[0],3)

    def test_legacy_maintenance_cannot_switch_policy_without_migration(self):
        with self.assertRaises(SystemExit): index.require_distinct_source_policy(self.db)
        self.db.execute('BEGIN IMMEDIATE')
        restore(self.db, self.raw)
        index.require_distinct_source_policy(self.db)
        self.db.rollback()

    def test_failure_after_refresh_rolls_back_views_totals_and_fts(self):
        # Exercise the older lookup-view compatibility path inside the transaction.
        self.db.execute('DROP VIEW beneficiarios')
        self.db.execute('CREATE VIEW beneficiarios AS SELECT id FROM beneficiario')
        self.db.commit()
        original_refresh = index.refresh_published_totals
        def fail_after_refresh(db):
            original_refresh(db)
            raise RuntimeError('simulated late failure')
        self.db.execute('BEGIN IMMEDIATE')
        with patch.object(index, 'refresh_published_totals', fail_after_refresh):
            with self.assertRaises(RuntimeError): restore(self.db, self.raw)
        self.db.rollback()
        self.assertEqual(self.db.execute('SELECT COUNT(*) FROM sqlite_master WHERE name="concesion_observacion"').fetchone()[0],0)
        self.assertEqual([r[1] for r in self.db.execute('PRAGMA table_info(beneficiarios)')], ['id'])
        self.assertIsNone(self.db.execute("SELECT value FROM meta WHERE key='source_record_policy'").fetchone())
        self.assertEqual(self.db.execute('SELECT COUNT(*) FROM concesion_dup').fetchone()[0],1)
        self.assertIsNone(self.db.execute('SELECT n_concesiones FROM beneficiario').fetchone()[0])

    def test_mismatch_rolls_back_all_changes(self):
        self.db.execute('DELETE FROM concesion WHERE id=3')
        self.db.commit()
        self.db.execute('BEGIN IMMEDIATE')
        with self.assertRaises(ValueError): restore(self.db,self.raw)
        self.db.rollback()
        self.assertEqual(self.db.execute('SELECT COUNT(*) FROM concesiones').fetchone()[0],2)
        self.assertEqual(self.db.execute('SELECT COUNT(*) FROM sqlite_master WHERE name="concesion_observacion"').fetchone()[0],0)

if __name__ == '__main__': unittest.main()
