import sqlite3
import unittest
from pipeline.alerts import build_fraccionamiento

class GrantPatternsTest(unittest.TestCase):
    def test_calls_are_clustered_separately_and_public_flat_groups_are_retained(self):
        db = sqlite3.connect(':memory:')
        db.execute('''CREATE TABLE concesiones (id INTEGER, nif TEXT, beneficiario_id INTEGER, beneficiario_nombre TEXT, organismo TEXT, organismo_norm TEXT, ccaa TEXT, fecha TEXT, importe REAL, anio INTEGER, id_convocatoria INTEGER, codigo_bdns TEXT, titulo TEXT, instrumento_slug TEXT)''')
        rows = [(1,'G123','ASOCIACION','2020-01-01',185000,10),(2,'G123','ASOCIACION','2020-01-02',186000,20),(3,'G123','ASOCIACION','2020-01-03',185000,10)]
        db.executemany('INSERT INTO concesiones VALUES (?, ?, 1, ?, "ORG", "ORG", "X", ?, ?, 2020, ?, "BDNS", "TITLE", "subvencion")', rows)
        self.assertEqual(build_fraccionamiento(db), 1)
        self.assertEqual(db.execute('SELECT n, puntuacion FROM alert_fraccion').fetchone()[0], 2)
        self.assertEqual({r[0] for r in db.execute('SELECT concesion_id FROM alert_fraccion_item')}, {1,3})
        db.close()

if __name__ == '__main__': unittest.main()
