"""Descriptive snapshot of prior public offices at the time of grants."""
from __future__ import annotations

import json
import math
import os
import re
import sqlite3
from collections import defaultdict
from contextlib import closing
from dataclasses import dataclass
from itertools import groupby
from pathlib import Path

if __package__:
    from .nombres import fold_name
else:
    from nombres import fold_name

ROOT = Path(__file__).resolve().parents[1]
START, END = "2019-06-15", "2023-06-16"
GOVERNMENT = re.compile(
    r"^(MINISTR[OA]|SECRETARI[OA] DE ESTADO|SUBSECRETARI[OA]|"
    r"DIRECTOR[A]? GENERAL|DELEGAD[OA] DEL GOBIERNO)\b"
)


def local_names(db):
    # Reject names found in multiple municipalities or still present in 2019.
    offices = defaultdict(set)
    renewed = set()
    for given, first, last, place, province, until in db.execute(
        "SELECT pila,ap1,ap2,ine,provincia,hasta FROM local.politico"
    ):
        parts = [fold_name(part) for part in (first, last, given)]
        if all(len(part) >= 2 for part in parts):
            # Given names may be abbreviated or translated across elections.
            surnames = (place, *parts[:2])
            if not until or until >= START:
                renewed.add(surnames)
            offices[" ".join(parts)].add((surnames, fold_name(province)))
    result = {}
    for name, places in offices.items():
        if len(places) == 1:
            surnames, region = next(iter(places))
            if surnames[0] and region and surnames not in renewed:
                result[name] = region
    return result


def national_events(db):
    # Approximate BOE surnames by the last two words. Compound names can be missed.
    events = defaultdict(list)
    for name, date, kind, role in db.execute(
        "SELECT nombre,fecha_publicacion,tipo,cargo FROM boe.evento ORDER BY fecha_publicacion"
    ):
        words = fold_name(name).split()
        if len(words) < 3 or min(map(len, words)) < 2:
            continue
        key = " ".join(words[-2:] + words[:-2])
        events[key].append((date, kind == "cese" and bool(GOVERNMENT.match(fold_name(role)))))
    return events


def prior_exit(events, day):
    # A later appointment or an event on the grant date makes the signal uncertain.
    latest = max((date for date, _ in events if date <= day), default=None)
    return latest is not None and latest < day and all(
        exit for date, exit in events if date == latest
    )


def observed(day, first, last, dismissal):
    # The compact extract keeps the latest dismissal only. When a reappointment
    # follows it, do not infer an uninterrupted term through the gap.
    if not first or first >= day:
        return False
    if not dismissal or dismissal < first:
        return True
    if last and last >= dismissal:
        return last > dismissal and last < day
    return day < dismissal


@dataclass(frozen=True)
class Company:
    cents: int
    calls: int
    stratum: tuple
    local: bool
    national: bool
    any_date: bool
    bounded: bool

    @property
    def hit(self):
        return self.local or self.national


GRANTS = """
SELECT b.id, c.fecha, c.id, c.id_convocatoria, c.sector_id, round(c.importe*100)
FROM beneficiario b
JOIN lut_persona p ON p.id=b.persona_id
JOIN concesion c ON c.beneficiario_id=b.id
WHERE c.fecha BETWEEN ? AND ? AND c.importe>0 AND p.nif GLOB '[AB]*'
  AND c.instrumento_id=(SELECT id FROM lut_instrumento WHERE slug='subvencion')
ORDER BY b.id, c.fecha, c.id
"""
DIRECTORS = """
SELECT e.beneficiario_id, e.provincia, e.fecha_disolucion, p.nombre_key,
       a.fecha_alta, a.fecha_ultimo, a.fecha_cese
FROM borme_empresa e
JOIN borme_persona p ON p.beneficiario_id=e.beneficiario_id
JOIN registry.persona_cargo a ON a.registro_key=e.registro_key
  AND a.nombre_key=p.nombre_key AND a.rol=p.rol
WHERE e.confianza='alta' AND e.n_candidatas=1 AND p.rol='A' AND p.kind='P'
ORDER BY e.beneficiario_id
"""


def cohort(db):
    local, national = local_names(db), national_events(db)
    directors = groupby(db.execute(DIRECTORS), key=lambda row: row[0])
    current, roles = next(directors, (None, None))
    sample = []
    universe = 0
    for company, rows in groupby(db.execute(GRANTS, (START, END)), key=lambda row: row[0]):
        universe += 1
        while current is not None and current < company:
            current, roles = next(directors, (None, None))
        if current != company:
            continue
        board = list(roles)
        provinces = {fold_name(p) for p in board[0][1].split("/")}
        dissolution = board[0][2]
        grants = list(rows)
        first = grants[0][1]
        if dissolution and dissolution <= first:
            continue
        calls = {g[3] for g in grants}
        if None in calls or 0 in calls:
            continue
        terms = [(name, dates, local.get(name) in provinces, national.get(name, ()))
                 for _, _, _, name, *dates in board]
        active = [t for t in terms if observed(first, *t[1])]
        if not active:
            continue
        municipal = any(t[2] for t in active)
        state = any(prior_exit(t[3], first) for t in active)
        bounded = any(
            dates[2] > first and (regional or prior_exit(events, first))
            for _, dates, regional, events in active
        )
        later = any(
            observed(day, *dates) and (regional or prior_exit(events, day))
            for _, dates, regional, events in terms if regional or events
            for _, day, *_ in grants if day > first and (not dissolution or day < dissolution)
        )
        sample.append(Company(
            sum(int(g[5]) for g in grants), len(calls),
            (first[:4], grants[0][4], len(active)), municipal, state, municipal or state or later, bounded,
        ))
    return universe, sample


def totals(group):
    return {
        "companies": len(group), "matches": sum(c.hit for c in group),
        "local": sum(c.local for c in group), "national": sum(c.national for c in group),
        "bounded": sum(c.bounded for c in group),
        "anyDate": sum(c.any_date for c in group), "cents": sum(c.cents for c in group),
    }


def compare(sample, selected):
    groups = [[], []]
    strata = defaultdict(lambda: [[], []])
    for company in sample:
        index = 0 if selected(company) else 1
        groups[index].append(company)
        strata[company.stratum][index].append(company.hit)
    # Weight each stratum by n1*n0/(n1+n0), so a tiny reference group
    # cannot drive the adjusted comparison. Also compute Mantel-Haenszel
    # odds with the Robins, Breslow & Greenland (1986) log variance.
    weight_sum = numerator = denominator = left = middle = right = 0.0
    size, weighted = 0, [0.0, 0.0]
    for pair in strata.values():
        if all(pair):
            n1, n0 = map(len, pair)
            n = n1 + n0
            size += n
            weight = n1 * n0 / n
            weight_sum += weight
            a, c = map(sum, pair)
            b, d = n1 - a, n0 - c
            pos, neg = a * d / n, b * c / n
            numerator += pos
            denominator += neg
            left += (a + d) * pos / n
            middle += ((a + d) * neg + (b + c) * pos) / n
            right += (b + c) * neg / n
            for index, hits in enumerate(pair):
                weighted[index] += weight * sum(hits) / len(hits)
    odds = None
    if numerator and denominator:
        ratio = numerator / denominator
        variance = (left / numerator**2 + middle / (numerator * denominator)
                    + right / denominator**2) / 2
        factor = math.exp(1.96 * math.sqrt(variance))
        odds = {"ratio": ratio, "low": ratio / factor, "high": ratio * factor}
    return {
        "odds": odds,
        "selected": totals(groups[0]), "reference": totals(groups[1]),
        "comparable": size, "adjusted": [v / weight_sum for v in weighted] if size else [],
    }


def report(db):
    universe, sample = cohort(db)
    if not sample:
        raise ValueError("No hay empresas con cargos observables")
    threshold = sorted(c.cents for c in sample)[len(sample) * 9 // 10]
    return {
        "start": START, "end": END,
        "snapshot": db.execute("SELECT valor FROM borme_meta WHERE clave='generado_en'").fetchone()[0],
        "universe": universe, "sample": totals(sample), "thresholdCents": threshold,
        "repeat": compare(sample, lambda c: c.calls >= 2),
        "largest": compare(sample, lambda c: c.cents >= threshold),
    }


def source(key, default):
    return Path(os.environ.get(key, ROOT / "data" / default)).resolve().as_uri() + "?mode=ro"


if __name__ == "__main__":
    with closing(sqlite3.connect(source("BDNS_DB", "bdns.sqlite"), uri=True)) as connection:
        connection.execute("ATTACH ? AS local", (source("POLITICOS_DB", "politicos.sqlite"),))
        connection.execute("ATTACH ? AS boe", (source("BOE_DB", "boe/altos.sqlite"),))
        connection.execute("ATTACH ? AS registry", (source("BORME_DB", "borme/borme.sqlite"),))
        connection.execute("PRAGMA query_only=ON")
        print(json.dumps(report(connection), indent=2))
