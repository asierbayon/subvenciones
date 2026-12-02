import sqlite3
import unittest
from pipeline.programme_share import materialize


class ProgrammeShareTest(unittest.TestCase):
    def setUp(self):
        self.db=sqlite3.connect(':memory:')
        self.db.executescript('''CREATE TABLE meta(key TEXT PRIMARY KEY,value TEXT);
          INSERT INTO meta VALUES ('source_record_policy','distinct_id_v1'),('detectors_stale','0'),('detector_generation','g');
          CREATE TABLE lut_instrumento(id INTEGER,slug TEXT); INSERT INTO lut_instrumento VALUES (1,'subvencion'),(2,'garantia');
          CREATE TABLE lut_persona(id INTEGER,nif TEXT); INSERT INTO lut_persona VALUES (1,'B44728491'),(2,'B98932379');
          CREATE TABLE beneficiario(id INTEGER,persona_id INTEGER); INSERT INTO beneficiario VALUES (1,1),(2,2);
          CREATE TABLE concesion(id INTEGER,id_convocatoria INTEGER,anio INTEGER,beneficiario_id INTEGER,importe REAL,instrumento_id INTEGER);
          CREATE INDEX idx_con_beneficiario ON concesion(beneficiario_id,anio);
          INSERT INTO concesion VALUES (1,10,2020,1,10000,1),(2,10,2020,2,90000,1),
          (3,10,2021,1,60000,1),(4,10,2021,2,40000,1),(5,10,2022,1,100000,1),
          (6,11,2021,1,900000,1),(7,10,2021,1,900000,2);''')

    def tearDown(self): self.db.close()
    def test_exact_call_full_year_and_cash_scope(self):
        self.assertEqual(materialize(self.db),1)
        row=self.db.execute('SELECT call_id,anio_anterior,anio_actual,cuota_anterior,cuota_actual FROM programme_share').fetchone()
        self.assertEqual(row,(10,2020,2021,0.1,0.6))
        self.assertEqual(self.db.execute('SELECT grant_id FROM programme_share_item ORDER BY grant_id').fetchall(),[(1,),(3,)])

    def test_no_zero_denominator_or_partial_year(self):
        self.db.execute('DELETE FROM concesion WHERE anio=2020')
        self.assertEqual(materialize(self.db),0)


if __name__ == '__main__': unittest.main()
