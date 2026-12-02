import io
import sqlite3
import unittest
from pipeline.borme import parse_document
from pipeline.borme_recovery import recover


XML=b'''<?xml version="1.0"?><documento><metadatos><identificador>BORME-A-2020-1-01</identificador><titulo>ALICANTE</titulo><fecha_publicacion>20200101</fecha_publicacion></metadatos><texto><p class="articulo">123 - EMPRESA PRUEBA SL.</p><p class="parrafo">Extinci\xc3\xb3n. NIF B44728491. Datos registrales. T 100, F 10, S 8, H A 12345, I/A 1 (20.12.19).</p></texto></documento>'''


class Response(io.BytesIO):
    status=200
    def geturl(self): return 'https://www.boe.es/diario_borme/xml.php?id=BORME-A-2020-1-01'


class BormeRecoveryTest(unittest.TestCase):
    def setUp(self):
        acts=parse_document(XML)
        self.assertEqual(len(acts),1)
        self.assertEqual((acts[0].cierre,acts[0].nif),('extincion','B44728491'))
        self.db=sqlite3.connect(':memory:')
        self.db.executescript('''CREATE TABLE borme_empresa(beneficiario_id INTEGER,nif TEXT,nombre TEXT,hoja TEXT,registro_key TEXT,fuente_dis TEXT,fecha_disolucion TEXT,cierre TEXT);
          CREATE TABLE concesion(beneficiario_id INTEGER,fecha TEXT,instrumento_id INTEGER); CREATE INDEX idx_con_beneficiario ON concesion(beneficiario_id,fecha);
          CREATE TABLE lut_instrumento(id INTEGER,slug TEXT); INSERT INTO lut_instrumento VALUES (1,'subvencion');
          INSERT INTO concesion VALUES (1,'2020-02-01',1);''')
        self.db.execute("INSERT INTO borme_empresa VALUES (1,'B44728491','Empresa',?,?, 'BORME-A-2020-1-01','2019-12-20','extincion')", (acts[0].hoja,acts[0].registro_key))

    def tearDown(self): self.db.close()
    def test_validated_snapshot_deduplicated_and_failure_keeps_last_good(self):
        self.assertEqual(recover(self.db,lambda *a,**k:Response(XML)),(1,1))
        self.assertEqual(recover(self.db,lambda *a,**k:Response(XML)),(1,1))
        self.assertEqual(self.db.execute('SELECT COUNT(*) FROM borme_recovery_snapshot').fetchone()[0],1)
        self.assertEqual(self.db.execute('SELECT COUNT(*) FROM borme_recovery_match').fetchone()[0],1)
        self.assertEqual(recover(self.db,lambda *a,**k:Response(XML.replace(b'2020-1-01',b'2020-1-02'))),(0,1))
        self.assertEqual(self.db.execute('SELECT status FROM borme_recovery_attempt ORDER BY rowid').fetchall(), [('ok',),('ok',),('failed',)])
        self.assertEqual(self.db.execute('SELECT COUNT(*) FROM borme_recovery_snapshot').fetchone()[0],1)


if __name__ == '__main__': unittest.main()
