import unittest

from pipeline import build_index, contratos


class SourceAmountsTest(unittest.TestCase):
    def test_non_finite_amounts_are_missing(self):
        for value in ("Inf", "-Infinity", "NaN", "1e999"):
            with self.subTest(value=value):
                self.assertIsNone(build_index.parse_amount(value))
                self.assertIsNone(contratos.parse_amount(value))

    def test_invalid_award_amount_does_not_inherit_the_project_budget(self):
        xml = contratos.FIXTURE_ENTRY.replace(
            ">60</cbc:TaxExclusiveAmount>\n        </cac:LegalMonetaryTotal>",
            ">NaN</cbc:TaxExclusiveAmount>\n        </cac:LegalMonetaryTotal>",
        )
        row, = contratos.parse_entry(xml.encode(), "menores")
        self.assertEqual((row["importe"], row["importe_fuente"]), (None, "unknown"))

    def test_locale_and_negative_amount_rules_are_unchanged(self):
        for parse in (build_index.parse_amount, contratos.parse_amount):
            self.assertEqual(parse("1.234,50 €"), 1234.5)
            self.assertEqual(parse("0"), 0)
        self.assertEqual(build_index.parse_amount("-10,50"), -10.5)
        self.assertIsNone(contratos.parse_amount("-10,50"))
