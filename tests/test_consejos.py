import math
import sqlite3
import unittest

from pipeline.consejos import Company, cohort, compare, local_names, observed, prior_exit


class BoardTest(unittest.TestCase):
    def test_publication_bounds_and_gaps(self):
        self.assertFalse(observed("2020", "2020", "", ""))
        self.assertFalse(observed("2020", "2021", "", ""))
        self.assertFalse(observed("2020", "2019", "", "2020"))
        self.assertFalse(observed("2020", "2018", "2021", "2019"))
        self.assertFalse(observed("2020", "2018", "2019", "2019"))
        self.assertTrue(observed("2020", "2018", "2019", "2018"))
        self.assertTrue(observed("2020", "2019", "2021", "2018"))
        self.assertTrue(observed("2020", "2019", "", "2021"))

    def test_boe_uses_last_event_as_of_grant(self):
        events = [("2019", True), ("2021", False)]
        self.assertFalse(prior_exit(events, "2019"))
        self.assertTrue(prior_exit(events, "2020"))
        self.assertFalse(prior_exit(events, "2022"))
        self.assertFalse(prior_exit(events + [("2019", False)], "2020"))

    def test_cohort(self):
        db = sqlite3.connect(":memory:")
        self.addCleanup(db.close)
        db.executescript("""
            ATTACH ':memory:' AS local;
            ATTACH ':memory:' AS boe;
            ATTACH ':memory:' AS registry;
            CREATE TABLE local.politico(pila,ap1,ap2,ine,provincia,hasta);
            INSERT INTO local.politico VALUES
              ('Ana María','Paz','Gil','1','Álava','2019-06-14'),
              ('Ana','Paz','Gil','1','Álava','2023-06-16'),
              ('Luis','Dos','Ríos','1','Álava','2019-06-14'),
              ('Luis','Dos','Ríos','2','Álava','2019-06-14'),
              ('Eva','Sol','Mar','1','Álava','2019-06-14');
            CREATE TABLE boe.evento(nombre,fecha_publicacion,tipo,cargo);
            INSERT INTO boe.evento VALUES ('Pedro Oro Luz','2021-02-03','cese','Ministro de Cultura');
            CREATE TABLE lut_persona(id,nif);
            INSERT INTO lut_persona VALUES (1,'A1'),(2,'B2'),(3,'B3'),(4,'B4');
            CREATE TABLE beneficiario(id,persona_id);
            INSERT INTO beneficiario SELECT id,id FROM lut_persona;
            CREATE TABLE lut_instrumento(id,slug);
            INSERT INTO lut_instrumento VALUES (7,'subvencion'),(1,'prestamo');
            CREATE TABLE concesion(beneficiario_id,fecha,id,id_convocatoria,sector_id,importe,instrumento_id);
            INSERT INTO concesion VALUES
              (1,'2019-06-14',1,11,1,2000,7),(1,'2020-01-01',2,12,1,10,7),
              (1,'2020-02-01',3,12,1,20,7),(1,'2022-01-01',4,13,1,3000,1),
              (2,'2020-01-01',5,12,1,10,7),(2,'2022-01-01',6,13,1,20,7),
              (3,'2020-01-01',7,12,1,10,7),(4,'2020-01-01',8,12,1,10,7);
            CREATE TABLE borme_empresa(beneficiario_id,provincia,fecha_disolucion,registro_key,confianza,n_candidatas);
            INSERT INTO borme_empresa VALUES
              (1,'ARABA/ÁLAVA','',1,'alta',1),(2,'Madrid','',2,'alta',1),
              (3,'Álava','',3,'media',1),(4,'Álava','',4,'alta',1);
            CREATE TABLE borme_persona(beneficiario_id,nombre_key,rol,kind);
            INSERT INTO borme_persona VALUES
              (1,'SOL MAR EVA','A','P'),(1,'ORO LUZ PEDRO','A','P'),
              (2,'SOL MAR EVA','A','P'),(2,'ORO LUZ PEDRO','A','P'),
              (3,'SOL MAR EVA','A','P'),(4,'SOL MAR EVA','S','P');
            CREATE TABLE registry.persona_cargo AS
              SELECT beneficiario_id AS registro_key,nombre_key,rol,'2018-02-01' AS fecha_alta,
                     '' AS fecha_ultimo,'2023-01-01' AS fecha_cese FROM borme_persona;
        """)
        self.assertEqual(local_names(db), {"SOL MAR EVA": "ALAVA"})
        self.assertEqual(cohort(db), (4, [
            Company(3000, 1, ("2020", 1, 2), True, False, True, True),
            Company(3000, 2, ("2020", 1, 2), False, False, True, False),
        ]))

    def test_common_support_and_single_table_confidence_interval(self):
        sample = [Company(100, calls, (1,), i < hits, False, False, False)
                  for calls, hits in [(2, 2), (1, 1)] for i in range(4)]
        sample.append(Company(100, 1, (2,), True, False, True, False))
        result = compare(sample, lambda c: c.calls > 1)
        self.assertEqual(result["comparable"], 8)
        self.assertEqual(result["adjusted"], [.5, .25])
        self.assertEqual(result["odds"]["ratio"], 3)
        self.assertAlmostEqual(result["odds"]["high"], 3 * math.exp(1.96 * math.sqrt(7 / 3)))
        self.assertIsNone(compare(sample, lambda c: True)["odds"])


class PublishedSnapshotTest(unittest.TestCase):
    def test_published_totals_and_conclusion(self):
        import json
        from pathlib import Path

        data = json.loads((Path(__file__).resolve().parents[1] / "public/consejos.json").read_text())
        sample = data["sample"]
        self.assertLessEqual(sample["bounded"], sample["matches"])
        self.assertLessEqual(sample["matches"], sample["anyDate"])
        self.assertLessEqual(sample["companies"], data["universe"])
        for split in ("repeat", "largest"):
            result = data[split]
            for field, total in sample.items():
                self.assertEqual(result["selected"][field] + result["reference"][field], total)
            self.assertLess(result["odds"]["low"], 1)
            self.assertGreater(result["odds"]["high"], 1)
            selected, reference = result["adjusted"]
            self.assertEqual(round((selected - reference) * 100, 2), 0.01)
