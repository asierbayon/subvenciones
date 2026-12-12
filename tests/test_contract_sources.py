import json
import sqlite3
import unittest
from pipeline.contratos import (
    FIXTURE_ENTRY, parse_entry, clasificar_umbral, ensure_schema, ensure_contract_provenance,
    insert_contracts, ingest, index_party, winner_nifs,
)

class ContractSourceTest(unittest.TestCase):
    def test_explicit_fields_and_legacy_missingness(self):
        source = FIXTURE_ENTRY.replace('<cac:ProcurementProject>', '<cac:ProcurementProject><cac:RequiredCommodityClassification><cbc:ItemClassificationCode listURI="http://contrataciondelestado.es/codice/cl/2.04/CPV2008-2.04.gc">72000000-5</cbc:ItemClassificationCode></cac:RequiredCommodityClassification><cac:RequiredCommodityClassification><cbc:ItemClassificationCode>71000000-8</cbc:ItemClassificationCode></cac:RequiredCommodityClassification><cac:RequiredCommodityClassification><cbc:ItemClassificationCode listURI="https://example.org/other">73000000-2</cbc:ItemClassificationCode></cac:RequiredCommodityClassification>')
        source = source.replace('<cac:TenderResult>', '<cac:TenderingProcess><cac:TenderSubmissionDeadlinePeriod><cbc:EndDate>2020-06-01</cbc:EndDate></cac:TenderSubmissionDeadlinePeriod></cac:TenderingProcess><cac:ValidNoticeInfo><cbc:ContractModificationID>MOD-1</cbc:ContractModificationID></cac:ValidNoticeInfo><cac:TenderResult><cbc:ReceivedTenderQuantity>1</cbc:ReceivedTenderQuantity>')
        row = parse_entry(source.encode(), 'menores')[0]
        self.assertEqual(json.loads(row['cpv_proyecto']), ['72000000-5'])
        self.assertEqual(json.loads(row['cpv_proyecto_sin_lista']), ['71000000-8'])
        self.assertEqual((row['ofertas_recibidas'], row['fecha_limite_ofertas']), (1, '2020-06-01'))
        self.assertEqual(json.loads(row['modificaciones_expediente_publicadas']), ['MOD-1'])
        missing = parse_entry(FIXTURE_ENTRY.encode(), 'menores')[0]
        self.assertEqual(json.loads(missing['cpv_proyecto']), [])
        self.assertIsNone(missing['ofertas_recibidas'])
        self.assertIsNone(missing['modificaciones_expediente_publicadas'])
        db = sqlite3.connect(':memory:')
        ensure_schema(db)
        ensure_contract_provenance(db)
        insert_contracts(db, [row])
        self.assertEqual(db.execute('SELECT ofertas_recibidas, fecha_limite_ofertas FROM placsp_contrato').fetchone(), (1, '2020-06-01'))

    def test_identifier_schemes_match_between_prefilter_catalog_and_parser(self):
        source = FIXTURE_ENTRY.replace('schemeName="NIF"', 'schemeName = "nif"')
        source = source.replace('schemeName="DIR3"', 'schemeName = "dir3"').encode()
        self.assertEqual(winner_nifs(source), ['B98932379'])
        row, = parse_entry(source, 'perfiles')
        self.assertEqual(row['nif'], 'B98932379')
        self.assertEqual(row['dir3'], 'A10018358')
        self.assertEqual(index_party(source)[1], row['dir3'])

    def test_mixed_case_additional_winner_cannot_assign_full_award_to_first(self):
        source = FIXTURE_ENTRY.replace(
            'B98932379</cbc:ID>', 'B98932379</cbc:ID><cbc:ID schemeName="cif">A58818501</cbc:ID>',
        ).encode()
        self.assertEqual(winner_nifs(source), ['B98932379', 'A58818501'])
        rows = parse_entry(source, 'menores')
        self.assertEqual([row['nif'] for row in rows], winner_nifs(source))
        for row in rows:
            self.assertEqual((row['multiples_adjudicatarios'], row['importe'], row['importe_resultado']),
                             (1, None, 60))

    def test_lots_with_same_winner_are_preserved(self):
        start = FIXTURE_ENTRY.index('<cac:TenderResult>')
        end = FIXTURE_ENTRY.index('</cac:TenderResult>', start) + len('</cac:TenderResult>')
        result = FIXTURE_ENTRY[start:end]
        first = result.replace('<cac:AwardedTenderedProject>', '<cac:AwardedTenderedProject><cbc:ProcurementProjectLotID>001</cbc:ProcurementProjectLotID>')
        second = result.replace('<cac:AwardedTenderedProject>', '<cac:AwardedTenderedProject><cbc:ProcurementProjectLotID>002</cbc:ProcurementProjectLotID>').replace('>60</cbc:TaxExclusiveAmount>', '>80</cbc:TaxExclusiveAmount>')
        rows = parse_entry((FIXTURE_ENTRY[:start] + first + second + FIXTURE_ENTRY[end:]).encode(), 'perfiles')
        self.assertEqual([(r['lote'], r['importe']) for r in rows], [('001', 60), ('002', 80)])

    def test_existing_legacy_snapshot_cannot_mix_lot_versions_or_replace_other_issuer(self):
        db = sqlite3.connect(':memory:')
        ensure_schema(db)
        row = parse_entry(FIXTURE_ENTRY.encode(), 'menores')[0]
        insert_contracts(db, [row])
        with self.assertRaisesRegex(ValueError, 'side-by-side'):
            ingest(db, [], [], False)
        other = {**row, 'entrada_id': 'another-source-entry', 'dir3': 'another-issuer'}
        insert_contracts(db, [other])
        self.assertEqual(db.execute('SELECT COUNT(*) FROM placsp_contrato').fetchone()[0], 2)
        conflicting = {**row, 'dir3': 'another-issuer'}
        with self.assertRaisesRegex(ValueError, 'Conflicting source identity'):
            insert_contracts(db, [conflicting])
        updated = {**row, 'importe': 75, 'updated': row['updated'] + 'Z'}
        insert_contracts(db, [updated])
        self.assertEqual(db.execute('SELECT importe FROM placsp_contrato WHERE entrada_id=?', (row['entrada_id'],)).fetchone()[0], 75)
        with self.assertRaisesRegex(ValueError, 'entry ID'):
            insert_contracts(db, [{**row, 'entrada_id': ''}])

    def test_multiwinner_result_amount_is_not_assigned_to_each_winner(self):
        second = '<cac:WinningParty><cac:PartyIdentification><cbc:ID schemeName="NIF">A58818501</cbc:ID></cac:PartyIdentification></cac:WinningParty>'
        source = FIXTURE_ENTRY.replace('<cac:AwardedTenderedProject>', second + '<cac:AwardedTenderedProject>')
        rows = parse_entry(source.encode(), 'menores')
        self.assertEqual(len(rows), 2)
        for row in rows:
            self.assertIsNone(row['importe'])
            self.assertEqual(row['multiples_adjudicatarios'], 1)
            self.assertEqual((row['importe_resultado'], row['importe_resultado_fuente']), (60, 'award_tax_exclusive'))
            self.assertEqual(row['importe_fuente'], 'unknown')

    def test_source_and_type_are_not_inferred_from_amount(self):
        source = FIXTURE_ENTRY.replace('<cac:ProcurementProject>', '<cac:ProcurementProject><cbc:TypeCode>3</cbc:TypeCode>')
        row = parse_entry(source.encode(), 'menores')[0]
        self.assertEqual((row['tipo_contrato'], row['importe_fuente']), ('3', 'award_tax_exclusive'))
        payable = source.replace('<cbc:TaxExclusiveAmount currencyID="EUR">60</cbc:TaxExclusiveAmount>\n        </cac:LegalMonetaryTotal>', '<cbc:PayableAmount currencyID="EUR">60</cbc:PayableAmount>\n        </cac:LegalMonetaryTotal>')
        self.assertEqual(parse_entry(payable.encode(), 'menores')[0]['importe_fuente'], 'award_payable')
        budget = source.replace('<cbc:TaxExclusiveAmount currencyID="EUR">60</cbc:TaxExclusiveAmount>\n        </cac:LegalMonetaryTotal>', '</cac:LegalMonetaryTotal>')
        self.assertEqual(parse_entry(budget.encode(), 'menores')[0]['importe_fuente'], 'budget_tax_exclusive')
        foreign = source.replace('currencyID="EUR"', 'currencyID="USD"')
        missing = source.replace(' currencyID="EUR"', '')
        for xml in (foreign, missing):
            parsed = parse_entry(xml.encode(), 'menores')[0]
            self.assertIsNone(parsed['importe'])
            self.assertEqual(parsed['importe_fuente'], 'unknown')
        self.assertIsNone(clasificar_umbral(39669, '2', 'award_tax_exclusive'))
        self.assertIsNone(clasificar_umbral(39669, '3', 'award_payable'))
        self.assertIsNone(clasificar_umbral(39669, '', 'award_tax_exclusive'))
        self.assertEqual(clasificar_umbral(39669, '3', 'award_tax_exclusive')[0], 'obra')

if __name__ == '__main__': unittest.main()
