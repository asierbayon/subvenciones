import sys
import unittest
import sqlite3
from unittest.mock import patch
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'pipeline'))
import puertas_giratorias as pg
from puertas_giratorias import Movimiento, items_de

class FullEvidenceTest(unittest.TestCase):
    def test_more_than_eight_movements_are_retained(self):
        rows = [Movimiento('ayuda',str(i),'2020-01-01',100.0,'Ayuda','','','','','ORG','ORG','X') for i in range(17)]
        items = items_de(rows,'2019-01-01','2021-01-01')
        self.assertEqual(len(items),17)
        self.assertEqual({i.ref for i in items},{str(i) for i in range(17)})

    def test_large_nif_keeps_original_dates_and_ids(self):
        db=sqlite3.connect(':memory:')
        db.executescript("""
          CREATE TABLE pg_ayuda (nif TEXT,ref TEXT,fecha TEXT,importe REAL,administracion TEXT,departamento TEXT,organo TEXT,organismo TEXT,organismo_norm TEXT,ccaa TEXT,titulo TEXT,codigo_bdns TEXT);
          CREATE TABLE pg_contrato (nif TEXT,ref TEXT,fecha TEXT,importe REAL,administracion TEXT,departamento TEXT,organo TEXT,organismo TEXT,organismo_norm TEXT,ccaa TEXT,titulo TEXT,url TEXT);
          INSERT INTO pg_ayuda VALUES ('B123','1','2020-01-01',100,'A','D','O','O','O','X','T','1'), ('B123','2','2020-01-30',200,'B','D','O','O','O','X','T','2');
        """)
        with patch.object(pg,'HUGE_NIF',1): rows=pg.movimientos_de(db,'B123')
        self.assertEqual([(r.ref,r.fecha,r.administracion) for r in rows],[('1','2020-01-01','A'),('2','2020-01-30','B')])
        db.close()

if __name__ == '__main__': unittest.main()
