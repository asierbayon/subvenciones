import json
import sqlite3
import unittest
from pipeline.single_bidder_peers import materialize


class SingleBidderPeersTest(unittest.TestCase):
    def setUp(self):
        self.db=sqlite3.connect(':memory:')
        self.db.executescript('''CREATE TABLE placsp_meta(key TEXT PRIMARY KEY,value TEXT);
          INSERT INTO placsp_meta VALUES ('parser_identity_version','lot-v2'),('generado','g');
          CREATE TABLE placsp_contrato(entrada_id TEXT,expediente TEXT,nif TEXT,dir3 TEXT,tipo_contrato TEXT,fecha TEXT,cpv_proyecto TEXT,ofertas_recibidas INTEGER,fuente TEXT,url TEXT,lote TEXT,fecha_tipo TEXT,procedimiento TEXT,emergencia INTEGER,sin_concurrencia INTEGER,multiples_adjudicatarios INTEGER);''')
    def tearDown(self): self.db.close()
    def add(self,entry,nif,bids,feed='perfiles',lot='',day='2021-01-01'):
        self.db.execute('INSERT INTO placsp_contrato VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',(entry,entry,nif,'A12345678','2',day,json.dumps(['72000000-5']),bids,feed,'https://example.org',lot,'adjudicacion','1',0,0,0))

    def test_persistent_single_offers_relative_to_observed_peers(self):
        for i in range(3): self.add(f'a{i}','B44728491',1)
        for i in range(7): self.add(f'b{i}', 'B98932379' if i%2 else 'A58818501',2)
        self.add('a0','B44728491',1,feed='agregadas')
        self.add('future','B44728491',1,day='2022-01-01')
        self.add('lot','B44728491',1,lot='001')
        self.assertEqual(materialize(self.db),1)
        self.assertEqual(self.db.execute('SELECT nif,peer_count,peer_single_share,target_count,target_single_count FROM single_bidder_pattern').fetchone(),('B44728491',7,0.0,3,3))
        self.assertEqual(self.db.execute('SELECT COUNT(*) FROM single_bidder_pattern_item').fetchone()[0],10)

    def test_too_few_peers_are_not_evaluated_as_pattern(self):
        for i in range(3): self.add(f'a{i}','B44728491',1)
        self.assertEqual(materialize(self.db),0)

    def test_three_singles_without_elevated_target_rate_do_not_trigger(self):
        for i in range(3): self.add(f'a{i}','B44728491',1)
        for i in range(10): self.add(f'x{i}','B44728491',2)
        for i in range(10): self.add(f'b{i}', 'B98932379' if i%2 else 'A58818501',1 if i<4 else 2)
        self.assertEqual(materialize(self.db),0)

    def test_all_multi_offer_comparison_is_eligible_without_candidate(self):
        for i in range(3): self.add(f'a{i}','B44728491',2)
        for i in range(7): self.add(f'b{i}', 'B98932379' if i%2 else 'A58818501',2)
        self.assertEqual(materialize(self.db),0)
        self.assertGreater(int(self.db.execute("SELECT value FROM placsp_meta WHERE key='single_bidder_eligible_comparisons'").fetchone()[0]),0)


if __name__ == '__main__': unittest.main()
