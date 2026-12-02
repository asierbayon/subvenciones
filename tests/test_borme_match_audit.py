import sqlite3
import unittest
from pipeline.borme_match_audit import compare, publish


class BormeMatchAuditTest(unittest.TestCase):
    def setUp(self):
        self.old=sqlite3.connect(':memory:'); self.new=sqlite3.connect(':memory:')
        for db in (self.old,self.new): db.execute('CREATE TABLE borme_empresa(beneficiario_id INTEGER,nif TEXT,registro_key TEXT,confianza TEXT,nif_borme TEXT)')
        self.old.executemany('INSERT INTO borme_empresa VALUES (?,?,?,?,?)',[(1,'B44728491','A','alta','B44728491'),(2,'B98932379','B','alta','')])
        self.new.executemany('INSERT INTO borme_empresa VALUES (?,?,?,?,?)',[(9,'B44728491','C','alta','B98932379'),(8,'A58818501','D','media','')])

    def tearDown(self): self.old.close(); self.new.close()
    def test_stable_nif_match_and_registry_contradiction(self):
        counts,details=compare(self.old,self.new)
        self.assertEqual((counts['lost'],counts['gained'],counts['changed_registry'],counts['nif_contradiction']),(1,1,1,1))
        self.assertEqual(next(r for r in details if r['nif']=='B44728491')['status'],'changed_registry')
        publish(self.new,counts,details,'baseline.sqlite')
        self.assertEqual(self.new.execute("SELECT value FROM borme_match_audit WHERE key='nif_contradiction'").fetchone(),('1',))


if __name__ == '__main__': unittest.main()
