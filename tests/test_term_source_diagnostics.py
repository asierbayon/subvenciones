import io
import sqlite3
import unittest
from urllib.error import HTTPError
from pipeline.term_source_diagnostics import inspect, record


class Response(io.BytesIO):
    status=200


class TermSourceDiagnosticsTest(unittest.TestCase):
    def test_maintenance_and_unverified_success_are_distinct(self):
        self.assertEqual(inspect('https://example.org',lambda *a,**k: Response(b'Servicio en mantenimiento'))[0], 'maintenance')
        self.assertEqual(inspect('https://example.org',lambda *a,**k: Response(b'any response'))[0], 'responded_unverified')
        def forbidden(*args,**kwargs): raise HTTPError('https://example.org',403,'Forbidden',{},None)
        self.assertEqual(inspect('https://example.org',forbidden)[:2], ('http_error',403))

    def test_attempts_preserve_previous_observations(self):
        db=sqlite3.connect(':memory:')
        record(db,[('sil_current','https://example.org','2026-01-01','maintenance',200,'hash',10)])
        record(db,[('sil_current','https://example.org','2026-01-02','http_error',403,'',0)])
        self.assertEqual(db.execute('SELECT status FROM term_source_attempt ORDER BY attempted_at').fetchall(), [('maintenance',),('http_error',)])
        db.close()


if __name__ == '__main__': unittest.main()
