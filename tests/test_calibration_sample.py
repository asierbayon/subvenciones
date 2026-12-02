import sqlite3
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from pipeline.calibration_sample import main, sample


class CalibrationSampleTest(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(':memory:')
        self.db.executescript('''CREATE TABLE meta(key TEXT,value TEXT);
          CREATE TABLE case_evidence(concesion_id INTEGER,detector TEXT);
          CREATE TABLE lut_persona(id INTEGER,nif TEXT);
          CREATE TABLE lut_instrumento(id INTEGER,slug TEXT);
          CREATE TABLE concesion(id INTEGER,fecha TEXT,anio INTEGER,importe REAL,persona_id INTEGER,instrumento_id INTEGER);
          INSERT INTO meta VALUES ('source_record_policy','distinct_id_v1'),('detectors_stale','0'),('detector_generation','gen'),('case_detector_generation','gen'),('case_projection_version','authority-year-case-v3');
          INSERT INTO lut_persona VALUES (1,'B98932379'),(2,'12345678Z');
          INSERT INTO lut_instrumento VALUES (1,'subvencion'),(2,'garantia');
          INSERT INTO concesion VALUES (1,'2020-01-01',2020,100,1,1),(2,'2020-02-01',2020,200,1,1),
            (3,'2020-03-01',2020,300,1,1),(4,'2020-03-01',2020,300,2,1),(5,'2020-03-01',2020,300,1,2);
          INSERT INTO case_evidence VALUES (1,'pattern'),(1,'pattern'),(2,'pattern');''')

    def test_strata_are_deterministic_and_exclude_personal_and_guarantee(self):
        rows, metadata = sample(self.db, 'seed', 1)
        self.assertEqual(rows, sample(self.db, 'seed', 1)[0])
        self.assertEqual({r['flag'] for r in rows}, {'flagged', 'unflagged'})
        self.assertTrue(all(r['outcome'] == 'needs_review' for r in rows))
        self.assertEqual(sum(s['population'] for s in metadata['strata']), 3)
        self.assertIn('does not mean negative', metadata['caveats'])

    def test_stale_projection_rejected(self):
        self.db.execute("UPDATE meta SET value='old' WHERE key='case_detector_generation'")
        with self.assertRaises(ValueError):
            sample(self.db, 'seed', 1)

    def test_cli_preserves_existing_review_files(self):
        with tempfile.TemporaryDirectory() as directory:
            db_path = Path(directory) / 'db.sqlite'
            self.db.commit()
            with sqlite3.connect(db_path) as dest:
                self.db.backup(dest)
            output = Path(directory) / 'sample.csv'
            with patch.object(sys, 'argv', ['sample', '--db', str(db_path), '--output', str(output), '--seed', 'seed']):
                main()
                output.write_text('reviewed notes', encoding='utf-8')
                with self.assertRaises(FileExistsError): main()
            self.assertEqual(output.read_text(encoding='utf-8'), 'reviewed notes')

    def test_each_producer_revision_must_match_projection(self):
        scenarios=[
          [('programme_share_generation','gen'),('programme_share_revision','new')],
          [('registry_extinction_lead_detector_generation','gen'),('registry_extinction_run_status','evaluated'),('registry_extinction_lead_revision','new')],
          [('sanction_overlap_generation','gen'),('sanction_overlap_status','evaluated'),('sanction_overlap_revision','new')],
        ]
        for pairs in scenarios:
            with self.subTest(pairs=pairs):
                self.db.executemany('INSERT INTO meta VALUES (?,?)',pairs)
                with self.assertRaises(ValueError): sample(self.db,'seed',1)
                self.db.executemany('DELETE FROM meta WHERE key=?',[(key,) for key,_ in pairs])
        self.db.execute('CREATE TABLE placsp_meta(key TEXT,value TEXT)')
        self.db.executemany('INSERT INTO placsp_meta VALUES (?,?)',[('generado','g'),('single_bidder_revision','new'),('single_bidder_source_generation','g')])
        with self.assertRaises(ValueError): sample(self.db,'seed',1)

    def test_matching_revision_without_source_tables_fails_closed(self):
        self.db.executemany('INSERT INTO meta VALUES (?,?)',[('programme_share_generation','gen'),('programme_share_revision','p1'),('case_programme_share_revision','p1')])
        with self.assertRaisesRegex(ValueError,'source tables are missing'): sample(self.db,'seed',1)


if __name__ == '__main__':
    unittest.main()
