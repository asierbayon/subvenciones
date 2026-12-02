import sqlite3
import unittest
from pipeline.legacy_minor import archive, restore

class LegacyMinorTest(unittest.TestCase):
    def setUp(self):
        self.db=sqlite3.connect(':memory:')
        self.db.executescript('''
          CREATE TABLE meta (key TEXT PRIMARY KEY,value TEXT);
          INSERT INTO meta VALUES ('built_at','old');
          CREATE TABLE alert_contrato (id INTEGER PRIMARY KEY,nivel TEXT,nif TEXT,importe_concesiones REAL,motivo TEXT);
          CREATE TABLE alert_contrato_pieza (alert_id INTEGER,expediente TEXT,importe REAL);
          CREATE TABLE alert_contrato_item (alert_id INTEGER,concesion_id INTEGER);
          INSERT INTO alert_contrato VALUES (1,'menor_umbral','B123',30000,'old explanation'),(2,'mismo_organo','B123',10,'normal');
          INSERT INTO alert_contrato_pieza VALUES (1,'A',15000),(1,'B',15000);
        ''')
    def tearDown(self): self.db.close()
    def test_restore_remaps_collision_and_is_idempotent_across_rebuilds(self):
        self.assertEqual(archive(self.db),(1,2,0))
        self.db.execute('DELETE FROM alert_contrato_pieza'); self.db.execute('DELETE FROM alert_contrato')
        self.db.execute("INSERT INTO alert_contrato VALUES (1,'mismo_organo','B999',1,'new')")
        self.assertEqual(restore(self.db),(1,2,0))
        first=self.db.execute('SELECT restored_id FROM legacy_minor_lineage').fetchone()[0]
        self.assertNotEqual(first,1)
        restore(self.db)
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM alert_contrato WHERE nivel='menor_umbral'").fetchone()[0],1)
        self.assertEqual(self.db.execute('SELECT COUNT(*) FROM alert_contrato_pieza WHERE alert_id=?',(first,)).fetchone()[0],2)
        # A later rebuild reuses the former ID for a different record.
        self.db.execute('DELETE FROM alert_contrato_pieza'); self.db.execute('DELETE FROM alert_contrato')
        self.db.execute("INSERT INTO alert_contrato VALUES (?,'mismo_organo','B777',1,'different')",(first,))
        restore(self.db)
        second=self.db.execute('SELECT restored_id FROM legacy_minor_lineage').fetchone()[0]
        self.assertNotEqual(first,second)
        self.assertEqual(self.db.execute('SELECT nif FROM alert_contrato WHERE id=?',(first,)).fetchone()[0],'B777')
        self.assertEqual(self.db.execute('SELECT COUNT(*) FROM alert_contrato_pieza WHERE alert_id=?',(second,)).fetchone()[0],2)
        self.assertEqual(archive(self.db),(1,2,0))

    def test_same_header_with_changed_children_is_not_overwritten(self):
        archive(self.db)
        self.db.execute('DELETE FROM alert_contrato_pieza')
        self.db.execute("INSERT INTO alert_contrato_pieza VALUES (1,'NEW_VERIFIED',10000)")
        restore(self.db)
        self.assertEqual(self.db.execute('SELECT expediente FROM alert_contrato_pieza WHERE alert_id=1').fetchall(), [('NEW_VERIFIED',)])
        new_id = self.db.execute('SELECT restored_id FROM legacy_minor_lineage').fetchone()[0]
        self.assertNotEqual(new_id,1)
        self.assertEqual(self.db.execute('SELECT COUNT(*) FROM alert_contrato_pieza WHERE alert_id=?',(new_id,)).fetchone()[0],2)

    def test_multiple_stale_mappings_do_not_collide(self):
        self.db.execute("INSERT INTO alert_contrato VALUES (3,'menor_umbral','B456',4,'second')")
        archive(self.db)
        self.db.execute('DELETE FROM alert_contrato_pieza'); self.db.execute('DELETE FROM alert_contrato')
        self.db.execute("INSERT INTO alert_contrato VALUES (99,'mismo_organo','B999',1,'other')")
        restore(self.db)
        first = self.db.execute('SELECT restored_id FROM legacy_minor_lineage ORDER BY original_id').fetchall()
        self.db.execute('DELETE FROM alert_contrato_pieza'); self.db.execute('DELETE FROM alert_contrato')
        self.db.execute("INSERT INTO alert_contrato VALUES (100,'mismo_organo','B999',1,'other')")
        restore(self.db)
        new = self.db.execute('SELECT restored_id FROM legacy_minor_lineage ORDER BY original_id').fetchall()
        self.assertEqual(len(set(i[0] for i in new)),2)
        self.assertNotEqual(first,new)

if __name__ == '__main__': unittest.main()
