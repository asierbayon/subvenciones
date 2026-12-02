import sqlite3
import unittest
from pipeline.detector_coverage import publish


class DetectorCoverageTest(unittest.TestCase):
    def test_unavailable_differs_from_evaluated_empty(self):
        db=sqlite3.connect(':memory:')
        db.executescript('''CREATE TABLE meta(key TEXT PRIMARY KEY,value TEXT);
          INSERT INTO meta VALUES ('detector_generation','g'),('detectors_stale','0'),('registry_extinction_lead_detector_generation','g'),('registry_extinction_run_status','evaluated'),('registry_extinction_eligible_acts','1');
          CREATE TABLE registry_extinction_lead(grant_id INTEGER);''')
        publish(db)
        self.assertEqual(db.execute("SELECT status,candidates FROM detector_coverage WHERE detector='registry_extinction'").fetchone(), ('evaluated_no_candidates',0))
        self.assertEqual(db.execute("SELECT status,candidates FROM detector_coverage WHERE detector='single_bidder_peers'").fetchone(), ('unavailable',None))
        db.execute("UPDATE meta SET value='0' WHERE key='registry_extinction_eligible_acts'")
        publish(db)
        self.assertEqual(db.execute("SELECT status,candidates FROM detector_coverage WHERE detector='registry_extinction'").fetchone(), ('evaluated_no_eligible',0))
        db.execute("UPDATE meta SET value='1' WHERE key='detectors_stale'")
        publish(db)
        self.assertEqual(db.execute("SELECT status,candidates FROM detector_coverage WHERE detector='registry_extinction'").fetchone(), ('unavailable',None))
        db.close()


if __name__ == '__main__': unittest.main()
