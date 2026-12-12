"""Extract Madrid's domestic advertising by channel and support, without VAT.

Source: Ayuntamiento de Madrid, Publicidad institucional, CC BY 4.0.
Run with uv run --with openpyxl==3.1.5 pipeline/publicidad_madrid.py [cache_dir]
"""

import hashlib
import json
import sys
import urllib.request
from collections import defaultdict
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path

from openpyxl import load_workbook

ROOT = Path(__file__).resolve().parents[1]
BASE = "https://datos.madrid.es/dataset/300024-0-publicidad-institucional"
# Two full years on each side of the 2019 handover, plus 2022 to test excluding 2020.
BOOKS = {
    2017: (7, "3df5af7b25584206866a56de6716b3e444382fe0057e0cfeea8ae501ad44360f"),
    2018: (4, "a522106435e338b3c49bb67fab6191e2f552fd63648e7c9e438bc488d3598bf4"),
    2020: (34, "3b3baa2e1d3cb2e71699f9aac7fc73e343c3bf05b0e5fe20a992a021823d27d3"),
    2021: (3, "52bf17a2bb9bef7f3f9407e7c6e86295b6095cac4669cbcf4c0cc795b463374b"),
    2022: (5, "ec6978f04793cbb3b0e66fe1df0d0dfb19d9a474728885d73d711430d4efc470"),
}
CHANNELS = {"INTERNET": "Internet", "RADIO": "Radio", "PRENSA": "Prensa"}


def extract(cache, year, resource, digest):
    name = f"300024-{resource}-publicidad-institucional-xlsx"
    url = f"{BASE}/resource/{name}/download/{name}.xlsx"
    path = cache / f"{year}.xlsx"
    if not path.exists():
        with urllib.request.urlopen(url, timeout=60) as response:
            data = response.read()
        if hashlib.sha256(data).hexdigest() != digest:
            raise ValueError(f"Revisar nueva versión de {url}")
        path.write_bytes(data)
    if hashlib.sha256(path.read_bytes()).hexdigest() != digest:
        raise ValueError(f"Fichero inesperado: {path}")
    book = load_workbook(path, read_only=True, data_only=True)
    try:
        sheet, = [s for s in book if "MEDIO_SOPORTE" in s.title]
        rows = iter(sheet.values)
        if next(rows)[:4] != ("UNIDAD", "MEDIO", "SOPORTE", "IMPORTE SIN IVA"):
            raise ValueError(f"Revisar columnas de {year}")
        totals = defaultdict(Decimal)
        refs = defaultdict(list)
        for line, row in enumerate(rows, 2):
            if not any(row):
                continue
            unit, channel, support, value = row[:4]
            if not (unit and channel and support) or not isinstance(value, (int, float)):
                raise ValueError(f"Revisar fila {line} de {year}")
            if channel not in CHANNELS:
                continue
            key = CHANNELS[channel], support
            totals[key] += Decimal(str(value))
            refs[key].append(line)
        if {key[0] for key in totals} != set(CHANNELS.values()):
            raise ValueError(f"Faltan canales en {year}")
        return {
            "year": year, "url": url, "sheet": sheet.title,
            "entries": [
                {"channel": channel, "label": label,
                 "cents": int((totals[channel, label] * 100).to_integral_value(ROUND_HALF_UP)),
                 "lines": refs[channel, label]}
                for channel, label in sorted(totals)
            ],
        }
    finally:
        book.close()


if __name__ == "__main__":
    cache = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "data/raw/publicidad-madrid"
    cache.mkdir(parents=True, exist_ok=True)
    books = [extract(cache, y, *spec) for y, spec in BOOKS.items()]
    output = ROOT / "src/lib/publicidad-madrid.json"
    output.write_text(json.dumps(books, ensure_ascii=False).replace("}, {", "},\n{") + "\n", encoding="utf8")
