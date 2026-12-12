"""Municipality names used to decide whether a grant comes from that council.

The codes and the autonomous-community names match ``build_index.py``. A name
that belongs to more than one municipality is not resolved unless the grant's
community leaves a single candidate.
"""

from __future__ import annotations

import csv
import json
from dataclasses import dataclass
from pathlib import Path

from nombres import fold_name

HERE = Path(__file__).resolve().parent
MUNICIPIOS_CSV = HERE / "vendor" / "municipios.csv"

_PROVINCES = json.loads((HERE / "vendor" / "provincias.json").read_text(encoding="utf-8"))
PROVINCE_NAMES = {code: name for code, (name, _) in _PROVINCES.items()}
CCAA_BY_PROVINCE = {code: region for code, (_, region) in _PROVINCES.items()}

LOCAL_PREFIXES = (
    "ILUSTRE AYUNTAMIENTO DE ",
    "ILMO AYUNTAMIENTO DE ",
    "AYUNTAMIENTO DE LA ",
    "AYUNTAMIENTO DE LAS ",
    "AYUNTAMIENTO DE LOS ",
    "AYUNTAMIENTO DE EL ",
    "AYUNTAMIENTO DEL ",
    "AYUNTAMIENTO DE ",
    "AYUNTAMIENTO D ",
    "AJUNTAMENT DE LA ",
    "AJUNTAMENT DE LES ",
    "AJUNTAMENT DE ELS ",
    "AJUNTAMENT DE L ",
    "AJUNTAMENT DE ",
    "AJUNTAMENT D ",
    "AJUNTAMENT ",
    "CONCELLO DE ",
    "CONCELLO DA ",
    "CONCELLO DO ",
    "CONCELLO DAS ",
    "CONCELLO DOS ",
    "CONCELLO ",
    "MUNICIPIO DE ",
    "MUNICIPI DE ",
    "MUNICIPI D ",
    "CONCEJO DE ",
)


def muni_keys(nombre: str) -> list[str]:
    keys = [fold_name(nombre)]
    if "/" in nombre:
        for part in nombre.split("/"):
            keys.append(fold_name(part))
    if "," in nombre:
        left, right = nombre.split(",", 1)
        keys.append(fold_name(f"{right} {left}"))
        keys.append(fold_name(left))
    return [key for key in keys if key]


@dataclass(frozen=True)
class Municipio:
    ine: str
    nombre: str
    ccaa: str
    provincia: str


class MunicipioIndex:
    def __init__(self, path: Path = MUNICIPIOS_CSV) -> None:
        self.by_ine: dict[str, Municipio] = {}
        self.by_name: dict[str, list[str]] = {}
        with path.open(encoding="utf-8", newline="") as handle:
            for row in csv.DictReader(handle):
                ine = (row.get("municipio_id") or "").zfill(5)
                provincia = (row.get("provincia_id") or "").zfill(2)
                ccaa = CCAA_BY_PROVINCE.get(provincia)
                if ccaa is None:
                    continue
                municipio = Municipio(
                    ine=ine,
                    nombre=(row.get("nombre") or "").strip(),
                    ccaa=ccaa,
                    provincia=PROVINCE_NAMES.get(provincia, provincia),
                )
                self.by_ine[ine] = municipio
                for key in muni_keys(municipio.nombre):
                    bucket = self.by_name.setdefault(key, [])
                    if ine not in bucket:
                        bucket.append(ine)

    def lookup(self, folded: str, ccaa: str) -> list[str]:
        hits = self.by_name.get(folded, [])
        if not hits:
            return []
        if ccaa and ccaa not in ("", "No determinada"):
            narrowed = [ine for ine in hits if self.by_ine[ine].ccaa == ccaa]
            if len(narrowed) == 1:
                return narrowed
            return []
        if len(hits) == 1:
            return hits
        return []

    def resolve_text(self, text: str, ccaa: str) -> str | None:
        folded = fold_name(text)
        if not folded:
            return None
        found = self.lookup(folded, ccaa)
        if len(found) == 1:
            return found[0]
        for prefix in LOCAL_PREFIXES:
            if not folded.startswith(prefix):
                continue
            tail = folded[len(prefix) :].strip()
            if len(tail) < 3:
                return None
            found = self.lookup(tail, ccaa)
            if len(found) == 1:
                return found[0]
            return None
        return None
