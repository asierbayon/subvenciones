import sqlite3
import unittest
from pipeline.borme import publish_borme_admins


class BormeAdminDatesTest(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        self.db.execute("ATTACH DATABASE ':memory:' AS borme")
        self.db.executescript("""
            CREATE TABLE borme_empresa (beneficiario_id INTEGER, nif TEXT, registro_key TEXT, confianza TEXT);
            CREATE TABLE borme_persona (beneficiario_id INTEGER, rol TEXT, nombre TEXT, nombre_key TEXT, kind TEXT);
            INSERT INTO borme_empresa VALUES (1, 'A00000000', 'reg', 'alta');
            INSERT INTO borme_persona VALUES (1, 'A', 'Ana', 'ANA', 'P');
        """)

    def tearDown(self):
        self.db.close()

    def test_missing_events_remain_unknown(self):
        publish_borme_admins(self.db)
        self.assertEqual(self.db.execute('SELECT desde, hasta FROM borme_admins').fetchone(), ('', ''))

    def test_observed_and_superseded_cessation(self):
        self.db.executescript("""
            CREATE TABLE borme.persona_cargo (registro_key TEXT, rol TEXT, nombre_key TEXT, fecha_alta TEXT, fecha_ultimo TEXT, fecha_cese TEXT);
            INSERT INTO borme.persona_cargo VALUES ('reg', 'A', 'ANA', '2018-01-01', '2019-01-01', '2020-01-01');
        """)
        publish_borme_admins(self.db)
        self.assertEqual(self.db.execute('SELECT desde, hasta FROM borme_admins').fetchone(), ('2018-01-01', '2020-01-01'))
        self.db.execute("UPDATE borme.persona_cargo SET fecha_ultimo = '2020-01-01'")
        publish_borme_admins(self.db)
        self.assertEqual(self.db.execute('SELECT desde, hasta FROM borme_admins').fetchone(), ('2018-01-01', ''))
        self.db.execute("UPDATE borme.persona_cargo SET fecha_ultimo = '2021-01-01'")
        publish_borme_admins(self.db)
        self.assertEqual(self.db.execute('SELECT desde, hasta FROM borme_admins').fetchone(), ('2021-01-01', ''))


if __name__ == '__main__':
    unittest.main()
