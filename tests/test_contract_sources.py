import unittest
from pipeline.contratos import FIXTURE_ENTRY, parse_entry, clasificar_umbral

class ContractSourceTest(unittest.TestCase):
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
