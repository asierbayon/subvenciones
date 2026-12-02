import sqlite3
import unittest
from pipeline.procurement_legacy_leads import materialize


class LegacyLeadsTest(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(':memory:')
        self.db.executescript('''CREATE TABLE placsp_meta(key TEXT PRIMARY KEY,value TEXT);
        CREATE TABLE placsp_contrato(entrada_id TEXT,nif TEXT,dir3 TEXT,fecha TEXT,fecha_tipo TEXT,titulo TEXT,expediente TEXT,lote TEXT,fuente TEXT,url TEXT,menor INTEGER);''')

    def add(self, entry, day, title='Servicio de limpieza semanal', lot='', nif='B98932379', dir3='A12345678'):
        self.db.execute('INSERT INTO placsp_contrato VALUES (?,?,?,?,?,?,?,?,?,?,?)', (entry,nif,dir3,day,'publicacion',title,entry,lot,'menores','https://example.org',1))

    def test_strict_titles_dates_and_folder_distinctness(self):
        self.add('a','2020-01-01')
        self.add('b','2020-03-31')
        self.add('c','2020-04-01')
        self.add('d','2020-04-02')
        self.add('d','2020-04-02',lot='002')
        self.add('e','2020-04-02',title='Suministro')
        self.assertEqual(materialize(self.db), 1)
        self.assertEqual(self.db.execute('SELECT desde,hasta,n FROM procurement_legacy_lead').fetchone(), ('2020-03-31','2020-04-02',3))
        self.assertEqual(self.db.execute('SELECT COUNT(DISTINCT entrada_id) FROM procurement_legacy_lead_item').fetchone()[0], 3)

    def test_no_lead_without_exact_issuer_or_three_folders(self):
        for lot in ('001','002','003'): self.add('a','2020-01-01',lot=lot)
        self.add('b','2020-01-02',dir3='')
        self.add('c','2020-01-03',nif='12345678Z')
        self.assertEqual(materialize(self.db), 0)

    def test_republished_same_expediente_is_ambiguous(self):
        for entry in ('a','b','c','d'): self.add(entry,'2020-01-01')
        self.db.execute("UPDATE placsp_contrato SET expediente='same' WHERE entrada_id IN ('a','b')")
        self.assertEqual(materialize(self.db), 0)

    def test_overlapping_windows_share_one_case_without_losing_window_membership(self):
        for entry,day in [('a','2020-01-01'),('b','2020-01-02'),('c','2020-01-03'),('d','2020-04-01'),('e','2020-04-02')]: self.add(entry,day)
        self.assertEqual(materialize(self.db),1)
        self.assertEqual(self.db.execute('SELECT desde,hasta,n FROM procurement_legacy_lead').fetchone(), ('2020-01-01','2020-04-02',5))
        windows=self.db.execute('SELECT desde,hasta,n FROM procurement_legacy_lead_window ORDER BY desde').fetchall()
        self.assertEqual(len(windows),3)
        self.assertEqual(self.db.execute('SELECT COUNT(*) FROM procurement_legacy_lead_item').fetchone()[0],5)
        self.assertEqual(self.db.execute('SELECT COUNT(*) FROM procurement_legacy_lead_window_item').fetchone()[0],9)


if __name__ == '__main__': unittest.main()
