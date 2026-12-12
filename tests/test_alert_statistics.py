import sqlite3
import unittest

from pipeline.alerts import build_estadistica, build_fraccionamiento


class AlertStatisticsTest(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        self.addCleanup(self.db.close)
        self.db.execute("""
            CREATE TABLE concesiones (
              id INTEGER PRIMARY KEY, nif TEXT, beneficiario_id INTEGER, beneficiario_nombre TEXT,
              tipo_beneficiario TEXT, organismo TEXT, organismo_norm TEXT, ccaa TEXT, fecha TEXT,
              importe REAL, anio INTEGER, id_convocatoria INTEGER, codigo_bdns TEXT, titulo TEXT,
              instrumento_slug TEXT)
        """)

    def add_grants(self, body, amounts, day="2020-01-01"):
        self.db.executemany("""
            INSERT INTO concesiones VALUES (
              NULL, 'B123', 1, 'EMPRESA', 'Sociedad limitada', ?, ?, 'X', ?, ?,
              2020, 10, 'BDNS', 'TITLE', 'subvencion')
        """, [(body, body, day, amount) for amount in amounts])

    def test_median_of_even_outlier_peer_group_averages_the_middle_pair(self):
        self.add_grants("ORG", [100] * 20 + [200] * 19 + [100000])
        build_estadistica(self.db)
        self.assertEqual(self.db.execute("SELECT mediana, n_grupo FROM alert_outlier").fetchall(), [(150, 40)])

    def test_sum_at_180_days_reports_the_actual_boundary_and_median(self):
        self.add_grants("ORG", [90000])
        self.add_grants("ORG", [100000], "2020-06-29")
        self.assertEqual(build_fraccionamiento(self.db), 1)
        reason, = self.db.execute("SELECT motivo FROM alert_fraccion").fetchone()
        self.assertIn("Mediana del grupo: 95.000 €", reason)
        self.assertIn("hasta 180 días", reason)

    def test_round_share_counts_exact_multiples_and_all_eligible_grants(self):
        self.add_grants("ORG", [1000] * 40 + [1000.01] * 40)
        self.add_grants("SMALL", [1250] * 20 + [500] * 5)
        build_estadistica(self.db)
        self.assertEqual(self.db.execute(
            "SELECT n, cuota, cuota_global FROM alert_redondo"
        ).fetchall(), [(80, 0.5, 0.4)])

    def test_round_share_must_exceed_global_by_more_than_twenty_points(self):
        self.add_grants("ORG", [1000] * 50 + [1500] * 50)
        self.add_grants("OTHER", [1000] * 10 + [1500] * 90)
        build_estadistica(self.db)
        self.assertEqual(self.db.execute("SELECT SUM(alerta) FROM alert_redondo").fetchone(), (0,))
        self.add_grants("OTHER", [1500])
        build_estadistica(self.db)
        self.assertEqual(self.db.execute("SELECT organismo FROM alert_redondo WHERE alerta").fetchall(), [("ORG",)])
