import json
import sqlite3
import unittest
from pipeline.procurement_patterns import materialize


class ProcurementPatternsTest(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(':memory:')
        self.db.executescript('''CREATE TABLE placsp_meta(key TEXT PRIMARY KEY,value TEXT);
          INSERT INTO placsp_meta VALUES ('parser_identity_version','lot-v2');
          CREATE TABLE placsp_contrato(expediente TEXT,lote TEXT,nif TEXT,dir3 TEXT,tipo_contrato TEXT,fecha TEXT,importe REAL,cpv_proyecto TEXT,fuente TEXT,url TEXT,entrada_id TEXT,menor INTEGER,fecha_tipo TEXT,importe_fuente TEXT);''')

    def add(self, ref, day, **kwargs):
        row = dict(expediente=ref,lote='',nif='B98932379',dir3='A12345678',tipo_contrato='2',fecha=day,importe=8000,cpv_proyecto=json.dumps(['72000000-5']),fuente='perfiles',url='https://example.org',entrada_id=ref,menor=1,fecha_tipo='adjudicacion',importe_fuente='award_tax_exclusive')
        row.update(kwargs)
        self.db.execute('INSERT INTO placsp_contrato VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)', tuple(row.values()))

    def test_qualifying_rows_with_exact_sources_and_conflicting_duplicates(self):
        self.add('a','2020-01-01')
        self.add('a','2020-01-01',fuente='agregadas')  # Same publication across feeds.
        self.add('b','2020-02-01')
        self.add('c','2020-03-01')
        self.add('d','2020-03-02',importe_fuente='budget_tax_exclusive')
        self.add('e','2020-03-03',fecha_tipo='publicacion')
        self.assertEqual(materialize(self.db), 1)
        self.assertEqual(self.db.execute('SELECT n,importe_sin_iva FROM procurement_pattern').fetchone(), (3,24000))
        self.assertEqual(self.db.execute('SELECT COUNT(*) FROM procurement_pattern_item').fetchone()[0], 3)
        self.add('b','2020-02-01',fuente='menores',importe=9000)
        self.assertEqual(materialize(self.db), 0)

    def test_legacy_capture_fails_closed(self):
        self.db.execute("DELETE FROM placsp_meta WHERE key='parser_identity_version'")
        with self.assertRaises(ValueError): materialize(self.db)

    def test_rolling_window_and_multiple_lots(self):
        self.add('a','2020-01-01')
        self.add('b','2020-03-31')
        self.add('c','2020-04-01')
        self.add('d','2020-04-02')
        self.assertEqual(materialize(self.db), 1)
        self.assertEqual(self.db.execute('SELECT desde,hasta,n FROM procurement_pattern').fetchone(), ('2020-03-31','2020-04-02',3))
        self.db.execute('DELETE FROM placsp_contrato')
        for lot in ('001','002','003'):
            self.add('same','2020-01-01',lote=lot)
        self.assertEqual(materialize(self.db), 0)

    def test_empty_rebuild_failure_rolls_back_published_tables(self):
        for ref in ('a','b','c'): self.add(ref,'2020-01-01')
        self.assertEqual(materialize(self.db), 1)
        self.db.execute('DELETE FROM placsp_contrato')
        self.db.execute("CREATE TRIGGER reject_projection BEFORE INSERT ON placsp_meta WHEN NEW.key='procurement_pattern_version' BEGIN SELECT RAISE(ABORT,'failure'); END")
        with self.assertRaises(sqlite3.IntegrityError): materialize(self.db)
        self.assertEqual(self.db.execute('SELECT COUNT(*) FROM procurement_pattern').fetchone()[0], 1)
        self.assertEqual(self.db.execute('SELECT COUNT(*) FROM procurement_pattern_item').fetchone()[0], 3)

    def test_same_expediente_republished_with_different_entry_is_not_two_awards(self):
        self.add('same','2020-01-01',entrada_id='entry-a')
        self.add('same','2020-01-01',entrada_id='entry-b',fuente='agregadas')
        self.add('b','2020-01-02')
        self.add('c','2020-01-03')
        self.assertEqual(materialize(self.db), 0)

    def test_overlapping_windows_and_multiple_cpvs_share_one_episode(self):
        cpvs=json.dumps(['72000000-5','73000000-2'])
        for ref,day in [('a','2020-01-01'),('b','2020-01-02'),('c','2020-01-03'),('d','2020-04-01'),('e','2020-04-02')]:
            self.add(ref,day,cpv_proyecto=cpvs)
        self.assertEqual(materialize(self.db),1)
        self.assertEqual(self.db.execute('SELECT desde,hasta,n,importe_sin_iva FROM procurement_pattern').fetchone(),('2020-01-01','2020-04-02',5,40000))
        self.assertEqual(self.db.execute('SELECT COUNT(*) FROM procurement_pattern_window').fetchone()[0],6)
        self.assertEqual(self.db.execute('SELECT COUNT(*) FROM procurement_pattern_window_item').fetchone()[0],18)


if __name__ == '__main__': unittest.main()
