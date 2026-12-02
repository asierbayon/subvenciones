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
        stamp=dict(db.execute('SELECT key,value FROM detector_coverage_stamp'))
        self.assertEqual((stamp['meta:detector_generation'],stamp['table:registry_extinction_lead'],stamp['version']),('g','1','1'))
        self.assertTrue(stamp['created_at'])
        db.execute("UPDATE meta SET value='0' WHERE key='registry_extinction_eligible_acts'")
        publish(db)
        self.assertEqual(db.execute("SELECT status,candidates FROM detector_coverage WHERE detector='registry_extinction'").fetchone(), ('evaluated_no_eligible',0))
        db.execute("UPDATE meta SET value='1' WHERE key='detectors_stale'")
        publish(db)
        self.assertEqual(db.execute("SELECT status,candidates FROM detector_coverage WHERE detector='registry_extinction'").fetchone(), ('unavailable',None))
        db.close()

    def test_missing_child_table_cannot_publish_evaluated_status(self):
        db=sqlite3.connect(':memory:')
        db.executescript('''CREATE TABLE meta(key TEXT PRIMARY KEY,value TEXT);
          INSERT INTO meta VALUES ('detector_generation','g'),('detectors_stale','0'),('programme_share_generation','g'),('programme_share_revision','p'),('programme_share_eligible_pairs','1');
          CREATE TABLE programme_share(key TEXT); CREATE TABLE programme_share_item(key TEXT);''')
        publish(db)
        self.assertEqual(db.execute("SELECT status FROM detector_coverage WHERE detector='programme_share_change'").fetchone(),('evaluated_no_candidates',))
        db.execute('DROP TABLE programme_share_item')
        publish(db)
        self.assertEqual(db.execute("SELECT status FROM detector_coverage WHERE detector='programme_share_change'").fetchone(),('unavailable',))
        db.close()


if __name__ == '__main__': unittest.main()
