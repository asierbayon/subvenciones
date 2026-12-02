import sqlite3
import unittest
from pipeline.borme import assign_observed_aliases, company_key, registry_nif_conflicts


class BormeAliasMatchTest(unittest.TestCase):
    def setUp(self):
        self.db=sqlite3.connect(':memory:')
        self.db.execute("ATTACH DATABASE ':memory:' AS borme")
        self.db.executescript('''CREATE TEMP TABLE ben(id INTEGER PRIMARY KEY,nif TEXT,nombre TEXT,nombre_key TEXT);
          CREATE TABLE beneficiario(id INTEGER,persona_id INTEGER);
          CREATE TABLE beneficiario_alias(persona_id INTEGER,nombre TEXT,fecha_min TEXT,fecha_max TEXT);
          CREATE TABLE borme.sociedad_nombre(registro_key TEXT,nombre_key TEXT);
          CREATE TABLE borme_alias_match(beneficiario_id INTEGER,nombre TEXT,nombre_key TEXT,registro_key TEXT,fecha_min TEXT,fecha_max TEXT,PRIMARY KEY(beneficiario_id,nombre,nombre_key,registro_key));''')
        self.db.execute('INSERT INTO ben VALUES (1,?,?,?)',('B44728491','NOMBRE NUEVO EMPRESA',company_key('NOMBRE NUEVO EMPRESA')))
        self.db.execute('INSERT INTO beneficiario VALUES (1,10)')

    def tearDown(self): self.db.close()
    def add_alias(self,name):
        self.db.execute('INSERT INTO beneficiario_alias VALUES (10,?,?,?)',(name,'2018-01-01','2021-01-01'))
    def registry(self,name,sheet):
        self.db.execute('INSERT INTO borme.sociedad_nombre VALUES (?,?)',(sheet,company_key(name)))

    def test_aliases_on_same_sheet_preserve_dates(self):
        self.add_alias('ANTIGUA EMPRESA INDUSTRIAL')
        self.registry('ANTIGUA EMPRESA INDUSTRIAL','sheet1')
        self.registry('NOMBRE NUEVO EMPRESA','sheet1')
        row=assign_observed_aliases(self.db)[0]
        self.assertEqual((row[5],row[6]),(1,'sheet1'))
        self.assertEqual(self.db.execute("SELECT fecha_min,fecha_max FROM borme_alias_match WHERE nombre='ANTIGUA EMPRESA INDUSTRIAL'").fetchone(),('2018-01-01','2021-01-01'))

    def test_distinct_sheets_are_ambiguous(self):
        self.add_alias('ANTIGUA EMPRESA INDUSTRIAL')
        self.registry('ANTIGUA EMPRESA INDUSTRIAL','sheet1')
        self.registry('NOMBRE NUEVO EMPRESA','sheet2')
        row=assign_observed_aliases(self.db)[0]
        self.assertEqual((row[4],row[5],row[6]),('ambigua',2,None))

    def test_legacy_without_alias_table_uses_canonical_name(self):
        self.db.execute('DROP TABLE beneficiario_alias')
        self.registry('NOMBRE NUEVO EMPRESA','sheet1')
        self.assertEqual(assign_observed_aliases(self.db)[0][6],'sheet1')

    def test_any_conflicting_registry_nif_overrides_name(self):
        self.assertTrue(registry_nif_conflicts('B44728491',['B44728491','B98932379']))
        self.assertTrue(registry_nif_conflicts('B44728491',['B98932379']))
        self.assertFalse(registry_nif_conflicts('B44728491',['B44728491']))
        self.assertFalse(registry_nif_conflicts('B44728491',[]))

    def test_disjoint_aliases_on_same_sheet_across_nifs_are_ambiguous(self):
        self.db.execute('INSERT INTO ben VALUES (2,?,?,?)',('B98932379','OTRA EMPRESA INDUSTRIAL',company_key('OTRA EMPRESA INDUSTRIAL')))
        self.registry('NOMBRE NUEVO EMPRESA','sheet1')
        self.registry('OTRA EMPRESA INDUSTRIAL','sheet1')
        self.assertEqual([(r[0],r[4],r[6]) for r in assign_observed_aliases(self.db)],[(1,'ambigua',None),(2,'ambigua',None)])

    def test_usable_alias_can_resolve_empty_canonical_key(self):
        self.db.execute("UPDATE ben SET nombre_key='' WHERE id=1")
        self.add_alias('ANTIGUA EMPRESA INDUSTRIAL')
        self.registry('ANTIGUA EMPRESA INDUSTRIAL','sheet1')
        self.assertEqual(assign_observed_aliases(self.db)[0][6],'sheet1')


if __name__ == '__main__': unittest.main()
