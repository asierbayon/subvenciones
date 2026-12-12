import csv
import gzip
import hashlib
import json
import sqlite3
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from pipeline import project_index as projects


def classify(title, coofficial, authority, official):
    if title == "Fuera":
        return None
    return {
        "basis": "oficial" if official else "titulo",
        "countries": ["Perú", "Bolivia"],
        "topics": ["Agua", "Clima"],
        "terms": ["río", "clima"],
    }


class ProjectIndexTest(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        self.addCleanup(self.db.close)
        self.db.executescript("""
            CREATE TABLE meta(key TEXT PRIMARY KEY, value TEXT);
            INSERT INTO meta VALUES('built_at','2026-12-12');
            CREATE TABLE convocatorias(id INTEGER PRIMARY KEY, codigo_bdns, titulo, titulo_cooficial,
                                       organo, organismo, n_concesiones);
            INSERT INTO convocatorias VALUES
                (1,'2345','Río y clima','Riu','Órgano','Agencia',4),
                (2,'2346','Garantía',NULL,NULL,NULL,1),
                (3,'2347','Sin registros',NULL,NULL,NULL,0),
                (4,'2348','Cero',NULL,NULL,NULL,1),
                (5,'2349','Parcial',NULL,NULL,NULL,2),
                (6,'2350','Fuera',NULL,NULL,NULL,1);
            CREATE TABLE concesion(id INTEGER PRIMARY KEY, id_convocatoria, beneficiario_id,
                                    beneficiario_nombre, importe, fecha, instrumento_slug);
            CREATE VIEW concesiones AS SELECT * FROM concesion;
            INSERT INTO concesion VALUES
                (10,1,3,'Asociación Ñ',1.10,'2024-01-01','subvencion'),
                (11,1,3,'Asociación Ñ',1.10,'2024-01-01','subvencion'),
                (12,1,4,'Otra-ONG',2.05,'2025-01-02','subvencion'),
                (13,1,5,'Aval',500,'2026-01-01','garantia'),
                (14,2,3,'Aval',600,'2025-01-01','garantia'),
                (15,4,3,'ONG',0,'2025-01-01','subvencion'),
                (16,5,3,'ONG',5,'2025-01-01','subvencion'),
                (17,5,3,'ONG',NULL,'2025-01-01','subvencion'),
                (18,6,3,'ONG',99,'2025-01-01','subvencion');
        """)

    @patch.object(projects, "classify", side_effect=classify)
    def test_counts_each_id_once_preserving_unknown_and_zero(self, classify_mock):
        self.assertEqual(projects.rebuild(self.db, {10, 11, 13, 14}), 4)
        self.assertEqual(classify_mock.call_count, 6)
        classify_mock.assert_any_call("Río y clima", "Riu", "Órgano Agencia", True)
        classify_mock.assert_any_call("Garantía", "", "", False)
        self.assertEqual(
            self.db.execute("""SELECT call_id,basis,grants,recipients,cents,latest,official
                               FROM project_call ORDER BY call_id""").fetchall(),
            [
                (1, "oficial", 3, 2, 425, "2025-01-02", 2),
                (3, "titulo", 0, 0, None, None, 0),
                (4, "titulo", 1, 1, 0, "2025-01-01", 0),
                (5, "titulo", 2, 1, None, "2025-01-01", 0),
            ],
        )
        countries, topics, terms, search = self.db.execute(
            "SELECT countries,topics,terms,search FROM project_call WHERE call_id=1"
        ).fetchone()
        self.assertEqual(json.loads(countries), ["Perú", "Bolivia"])
        self.assertEqual(json.loads(topics), ["Agua", "Clima"])
        self.assertEqual(json.loads(terms), ["río", "clima"])
        self.assertEqual(
            set(search.split()),
            {"rio", "y", "clima", "riu", "organo", "agencia", "2345", "asociacion", "n", "otra", "ong"},
        )
        self.assertEqual(dict(self.db.execute("SELECT * FROM meta"))["project_index_v1"], "2026-12-12")

    def test_rebuild_shares_the_callers_transaction(self):
        with self.db, patch.object(projects, "classify", side_effect=classify):
            projects.rebuild(self.db, {10})
        with (
            self.assertRaises(ValueError),
            self.db,
            patch.object(projects, "classify", side_effect=ValueError),
        ):
            self.db.execute("UPDATE meta SET value='nueva' WHERE key='built_at'")
            projects.rebuild(self.db, set())
        self.assertEqual(self.db.execute("SELECT sum(official) FROM project_call").fetchone(), (1,))
        self.assertEqual(dict(self.db.execute("SELECT * FROM meta"))["project_index_v1"], "2026-12-12")
        with self.db, patch.object(projects, "classify", return_value=None):
            self.assertEqual(projects.rebuild(self.db, set()), 0)
        self.assertEqual(self.db.execute("SELECT count(*) FROM project_call").fetchone(), (0,))

    def test_only_registered_and_checked_purpose_20_files_supply_ids(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            self.assertEqual(projects.official_ids(self.db, root), set())
            self.db.executescript("""
                CREATE TABLE bdns_scope(file TEXT PRIMARY KEY, purpose, checked_at, total, kept);
                INSERT INTO bdns_scope VALUES('2026-12-12-test.csv.gz',20,'2026-12-12',2,1),
                                             ('other.csv.gz',21,'2026-12-12',2,1);
            """)
            path = root / "data/scopes/2026-12-12-test.csv.gz"
            path.parent.mkdir(parents=True)
            (path.parent / "unregistered.csv.gz").touch()
            with gzip.open(path, "wt", newline="") as stream:
                csv.writer(stream).writerows(
                    [projects.API_HEADER, ["11"] + [""] * (len(projects.API_HEADER) - 1)]
                )
            info = {
                "finalidad": 20,
                "checked_at": "2026-12-12",
                "total": 2,
                "filas": 1,
                "sha256": hashlib.sha256(path.read_bytes()).hexdigest(),
            }
            manifest = path.parent / "2026-12-12-test.json"
            manifest.write_text(json.dumps(info))
            self.assertEqual(projects.official_ids(self.db, root), {11})
            for key, value in (
                ("finalidad", 21),
                ("checked_at", "2026-12-11"),
                ("filas", 2),
                ("sha256", "0"),
            ):
                with self.subTest(key=key), self.assertRaises(ValueError):
                    manifest.write_text(json.dumps({**info, key: value}))
                    projects.official_ids(self.db, root)
