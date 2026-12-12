"""Clasificación descriptiva por convocatoria. Nunca infiere el destino del dinero."""

from __future__ import annotations

import re
from functools import lru_cache
from unicodedata import normalize

_ACCENTS = dict.fromkeys(range(0x300, 0x370))


def _fold(text: str) -> str:
    return normalize("NFD", text.lower()).translate(_ACCENTS)


# Solo nombres explícitos. No inferir un país de un gentilicio, ciudad o región.
# Omitimos topónimos locales frecuentes (Granada, Santa Lucía) y España.
_NAMES = """
Afganistán|Albania|Alemania|Andorra|Angola|Antigua y Barbuda|Arabia Saudí|Argelia|Argentina|Armenia
Australia|Austria|Azerbaiyán|Bahamas|Bangladés|Barbados|Baréin|Bélgica|Belice|Benín|Bielorrusia
Birmania|Bolivia|Bosnia y Herzegovina|Botsuana|Brasil|Brunéi|Bulgaria|Burkina Faso|Burundi|Bután
Cabo Verde|Camboya|Camerún|Canadá|Catar|Chad|Chequia|Chile|China|Chipre|Colombia|Comoras|Congo
Corea del Norte|Corea del Sur|Costa de Marfil|Costa Rica|Croacia|Cuba|Dinamarca|Dominica|Ecuador
Egipto|El Salvador|Emiratos Árabes Unidos|Eritrea|Eslovaquia|Eslovenia|Estados Unidos|Estonia
Esuatini|Etiopía|Filipinas|Finlandia|Fiyi|Francia|Gabón|Gambia|Georgia|Ghana|Grecia|Guatemala|Guinea
Guinea-Bisáu|Guinea Ecuatorial|Guyana|Haití|Honduras|Hungría|India|Indonesia|Irak|Irán|Irlanda
Islandia|Israel|Italia|Jamaica|Japón|Jordania|Kazajistán|Kenia|Kirguistán|Kiribati|Kosovo|Kuwait
Laos|Lesoto|Letonia|Líbano|Liberia|Libia|Liechtenstein|Lituania|Luxemburgo|Macedonia del Norte
Madagascar|Malasia|Malaui|Maldivas|Malí|Malta|Marruecos|Mauricio|Mauritania|México|Micronesia
Moldavia|Mónaco|Mongolia|Montenegro|Mozambique|Namibia|Nauru|Nepal|Nicaragua|Níger|Nigeria|Noruega
Nueva Zelanda|Omán|Países Bajos|Pakistán|Palaos|Palestina|Panamá|Papúa Nueva Guinea|Paraguay|Perú
Polonia|Portugal|Reino Unido|República Centroafricana|República Democrática del Congo
República Dominicana|Ruanda|Rumanía|Rusia|Samoa|San Cristóbal y Nieves|San Marino
San Vicente y las Granadinas|Santo Tomé y Príncipe|Senegal|Serbia|Seychelles
Sierra Leona|Singapur|Siria|Somalia|Sri Lanka|Sudáfrica|Sudán|Sudán del Sur|Suecia|Suiza|Surinam
Tailandia|Taiwán|Tanzania|Tayikistán|Timor Oriental|Togo|Tonga|Trinidad y Tobago|Túnez|Turkmenistán
Turquía|Tuvalu|Ucrania|Uganda|Uruguay|Uzbekistán|Vanuatu|Vaticano|Venezuela|Vietnam|Yemen|Yibuti
Zambia|Zimbabue
"""
_COUNTRIES = {
    _fold(name): name
    for line in _NAMES.strip().splitlines()
    for name in line.split("|")
}
_COUNTRIES.update(
    {
        "guinea bissau": "Guinea-Bisáu",
        "guinea-bissau": "Guinea-Bisáu",
        "guinea bisau": "Guinea-Bisáu",
        "rd congo": "República Democrática del Congo",
        "republica checa": "Chequia",
        "timor leste": "Timor Oriental",
        "bangladesh": "Bangladés",
        "mozambic": "Mozambique",
        "marroc": "Marruecos",
        "equador": "Ecuador",
        "myanmar": "Birmania",
        "arabia saudita": "Arabia Saudí",
        "qatar": "Catar",
        "illes salomo": "Islas Salomón",
        "islas salomon": "Islas Salomón",
    }
)
_COUNTRY = re.compile(
    r"\b(?:" + "|".join(sorted(_COUNTRIES, key=len, reverse=True)) + r")\b"
)
# Evitar la expresión de todos los países en títulos sin ninguna palabra distintiva.
_COUNTRY_TOKENS = {max(key.replace("-", " ").split(), key=len) for key in _COUNTRIES}
_WORD = re.compile(r"\w+")

_COOP = re.compile(
    r"\b(?:aecid|aexcid|aacid|accd|fons catala de cooperacio|ongds?|cooperaci(?:on|o) (?:internacional(?! empresarial)|"
    r"(?:para (?:el |o )?|al |ao |per al )(?:desarrollo|desenvolvemento|desenvolupament)"
    r"(?! de (?:las prestaciones|tareas)| del sistema social))|"
    r"(?:accion|accio|ayuda|axuda|ajuda|asistencia) humanitaria|"
    r"ayuda oficial al desarrollo|garapenerako lankidetza\w*)\b"
)


# En compensaciones económicas un país puede ser el origen de la crisis.
_COMPENSATION = re.compile(
    r"\b(?:compensar|compensacion|costes adicionales|paliar las repercusiones|"
    r"operadores \w+ crisis|ayudas? a la liquidez|operaciones de prestamo|ayudas? destinadas? a las explotaciones)\b"
)


@lru_cache(maxsize=4096)
def _agency(authority: str) -> str:
    match = _COOP.search(_fold(authority))
    return authority[match.start() : match.end()] if match else ""


# Una actividad y un tema independientes permiten comparar iniciativas nacionales.
# Para los demás accesos basta uno de los dos para etiquetar, sin exigir ambos.
_ACTIVITIES = {
    "Talleres y formación": (
        r"taller(?:es|s)?|seminarios?|jornadas? de sensibilizacion|cursos? de formacion|"
        r"capacitacion|escuelas? taller"
    ),
    "Arte y cultura": (
        r"esculturas?|artes?(?! graficas)|teatro|teatre|artesanias?(?! alimentaria)|"
        r"ceramica(?!, vidrio)|documental(?:es)?|"
        r"festival(?:es)?|exposicion(?:es)?|cine|mural(?:es)?|fotografia|relatos?|musica|danza|"
        r"artistic[oa]s?"
    ),
    "Comunicación y tecnología": (
        r"campan(?:a|as|ya|yes)(?! (?:20\d\d|\w+icola|de la pac))|sensibiliza\w+|"
        r"sensibilitzacio|periodistas?|plataforma(?: digital|s digitales)|portal(?:es)? web|"
        r"podcasts?|audiovisual(?:es)?"
    ),
}
_THEMES = {
    "Igualdad y derechos": (
        r"mujeres|dones|mulleres|genero|genere|igualdad|igualtat|igualdade|feminist\w*|"
        r"l(?:gtb|gbt)\w*|(?<!recuperacio, )trans(?!-forma| y part\b)|transgenero|transexual(?:es)?|diversidad sexual|"
        r"derechos humanos|autonomia economica|empoderamiento|inclusi\w+"
    ),
    "Pueblos y comunidades": (
        r"indigenas?|pueblos originarios|afro(?!nt)\w+|intercultural\w*|migrantes?|inmigrantes?|"
        r"refugiad[oa]s?|desplazad[oa]s?"
    ),
    "Clima y medio ambiente": (
        r"clima|climati\w+|medio ambiente|ambiental\w*|bosques?|forestal\w*|bioeconomia|"
        r"biodiversidad|manglar(?:es)?|transicion verde|inundacion(?:es)?|sequias?|residuos|"
        r"economia circular"
    ),
    "Agua y saneamiento": r"agua(?:s)?|saneamiento|higiene|cuencas? (?:del rio|hidrograficas?)|lagos?",
    "Producción y desarrollo rural": (
        r"cafe|semillas?|cultivos?|(?<!jose )camaron(?:es)?(?! de la isla)|cadena de valor|agricultur\w*|"
        r"agro(?:ecolog|forestal|alimentari|pecuari|industrial)\w*|pesca|acuicultura|"
        r"desarrollo rural|ganaderia"
    ),
    "Salud y alimentación": (
        r"salud|salut|(?:mal)?nutricion|alimentari[oa]s?|alimentacion|atencion sanitaria|"
        r"preservativos|condones"
    ),
    "Gobernanza y participación": (
        r"gobernanza|gobernabilidad|democracia|participacion ciudadana|administracion publica|"
        r"acceso a la justicia|justicia social|ciudadania global|cultura de paz"
    ),
    "Turismo y patrimonio": (
        r"turismo sostenible|turismo rural|desarrollo turistico|turistic[oa]s?|"
        r"conservacion del patrimonio"
    ),
}


def _patterns(groups):
    return [
        (label, re.compile(r"\b(?:" + pattern + r")\b"))
        for label, pattern in groups.items()
    ]


_ACT = _patterns(_ACTIVITIES)
_THEME = _patterns(_THEMES)


def classify(
    title: str, coofficial: str, authority: str, official: bool
) -> dict | None:
    """El alcance oficial se recibe del cruce por ID. El resto son pistas textuales."""
    source = normalize("NFC", title + "\n" + coofficial)
    text = _fold(source)
    agency = _agency(normalize("NFC", authority))
    cooperation = _COOP.search(text)
    places = []
    if not _COUNTRY_TOKENS.isdisjoint(_WORD.findall(text)):
        places = list(_COUNTRY.finditer(text))
    activities = [(label, m) for label, pattern in _ACT if (m := pattern.search(text))]
    if not (official or agency or cooperation or places or activities):
        return None
    themes = [(label, m) for label, pattern in _THEME if (m := pattern.search(text))]
    if official:
        basis = "oficial"
    elif agency:
        basis = "organismo"
    elif cooperation:
        basis = "titulo"
    elif places and (themes or activities) and not _COMPENSATION.search(text):
        basis = "lugar"
    elif activities and themes:
        basis = "actividad"
    else:
        return None

    terms = [agency] if basis == "organismo" else []
    if cooperation:
        terms.append(source[cooperation.start() : cooperation.end()])
    terms.extend(source[m.start() : m.end()] for m in places)
    terms.extend(source[m.start() : m.end()] for _, m in activities + themes)
    return {
        "basis": basis,
        "countries": list(dict.fromkeys(_COUNTRIES[m.group()] for m in places)),
        "topics": [label for label, _ in activities + themes],
        "terms": list(dict.fromkeys(terms)),
    }
