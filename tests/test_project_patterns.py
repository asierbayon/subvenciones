import unittest

from pipeline.project_patterns import classify


class ProjectPatternsTest(unittest.TestCase):
    def test_scope_and_agency_do_not_require_specific_subjects(self):
        self.assertEqual(
            classify("Convenio anual", "", "", True),
            {"basis": "oficial", "countries": [], "topics": [], "terms": []},
        )
        for agency in (
            "AGENCIA ESPAÑOLA DE COOPERACIÓN INTERNACIONAL PARA EL DESARROLLO",
            "Agència Catalana de Cooperació al Desenvolupament",
            "AACID",
        ):
            with self.subTest(agency=agency):
                result = classify("Convenio", "", agency, False)
                self.assertEqual(result["basis"], "organismo")
                self.assertIn(result["terms"][0], agency)

    def test_priority_and_literal_evidence(self):
        title = "Cooperación internacional. Mujeres, café y clima en ETIOPIA"
        result = classify(title, "", "AECID", True)
        self.assertEqual(result["basis"], "oficial")
        self.assertEqual(result["countries"], ["Etiopía"])
        self.assertIn("Clima y medio ambiente", result["topics"])
        self.assertIn("café", result["terms"])
        self.assertTrue(all(term in title for term in result["terms"]))
        self.assertEqual(classify(title, "", "AECID", False)["basis"], "organismo")
        self.assertEqual(classify(title, "", "", False)["basis"], "titulo")

    def test_coofficial_and_no_geographic_inference(self):
        for description in (
            "Proxectos de cooperación ao desenvolvemento",
            "Cooperació al desenvolupament",
            "Garapenerako lankidetzarako dirulaguntzak",
            "Acción humanitaria en Tegucigalpa",
        ):
            with self.subTest(description=description):
                result = classify("Convocatoria", description, "", False)
                self.assertEqual(result["basis"], "titulo")
                self.assertEqual(result["countries"], [])
                self.assertIn(result["terms"][0], description)

    def test_countries_and_topics_beyond_the_examples(self):
        for title, countries in (
            ("Camarón en Mozambique y Colombia", ["Mozambique", "Colombia"]),
            (
                "Salud en Guinea Ecuatorial y Guinea Bissau",
                ["Guinea Ecuatorial", "Guinea-Bisáu"],
            ),
            ("Higiene en Sudán del Sur", ["Sudán del Sur"]),
            ("Gobernanza del ecosistema Guatemala/Belice", ["Guatemala", "Belice"]),
            ("Seguridad alimentaria en el manglar de Costa Rica", ["Costa Rica"]),
            ("Alerta frente a inundaciones en Filipinas", ["Filipinas"]),
            ("Escuela Taller de Restauración de La Paz, Bolivia", ["Bolivia"]),
            (
                "Plantaciones de café en la República Dominicana",
                ["República Dominicana"],
            ),
        ):
            with self.subTest(title=title):
                result = classify(title, title.upper(), "", False)
                self.assertEqual(result["basis"], "lugar")
                self.assertEqual(result["countries"], countries)
                self.assertTrue(result["topics"])

    def test_nationwide_requires_activity_and_theme(self):
        for title in (
            "Taller de fotografía para mujeres",
            "Taller de escultura desde vivencias trans",
            "Documental sobre agricultura sostenible",
            "Relatos de resistencia, artes contra la violencia de género",
            "Plataforma digital para el desarrollo inclusivo",
            "Campaña por la biodiversidad",
            "Tallers sobre igualtat",
            "Festival de cine LGTBIQ+",
        ):
            with self.subTest(title=title):
                result = classify(title, "", "", False)
                self.assertEqual(result["basis"], "actividad")
                self.assertGreaterEqual(len(result["topics"]), 2)
                self.assertEqual(result["countries"], [])

    def test_unrelated_titles_and_partial_words(self):
        for title in (
            "Congreso en Perú",
            "Festival Flamenco Camarón de la Isla",
            "Concurso de arte José Camarón",
            "Subvención a operadores acuicultura crisis Ucrania",
            "Artesania i Consum, Pla de recuperació, trans",
            "Instituto de Cultura y Artes, subvención a Trans-Forma Asociación Cultural",
            "Programa de cooperación internacional empresarial en materia de I+D",
            "Taller de mantenimiento",
            "Proyectos de igualdad",
            "Transporte en vehículos de transición energética",
            "Ayudas a la agricultura sostenible",
            "Taller para afrontar el endeudamiento",
            "Cooperación entre municipios",
            "Curso académico en Irlanda",
            "Campaña 2026 de ayudas a cultivos",
            "Protección de animales de Granada",
            "Subvenciones al teatro en Cuenca",
            "Acuerdo de cooperación para el desarrollo de las prestaciones sociales",
            "Ayudas a la industria de artes gráficas y valorización de residuos",
            "Sector de la agricultura, campaña vitícola 2025",
            "Compensación de costes a empresas de pesca por la guerra de Ucrania",
            "Centro de salud en el mercado de Santa Lucía (A Coruña)",
        ):
            with self.subTest(title=title):
                self.assertIsNone(
                    classify(
                        title,
                        "",
                        "Ministerio de Asuntos Exteriores, Unión Europea y Cooperación",
                        False,
                    )
                )


if __name__ == "__main__":
    unittest.main()
