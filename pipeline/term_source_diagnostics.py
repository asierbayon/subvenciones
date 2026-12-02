#!/usr/bin/env python3
"""Record actual bounded checks of official political-term sources, without inferring terms."""
from __future__ import annotations
import argparse
from datetime import datetime, timezone
import hashlib
from pathlib import Path
import sqlite3
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

SOURCES = (
    ('sil_current', 'https://concejales.redsara.es/consulta'),
    ('interior_downloads', 'https://infoelectoral.interior.gob.es/es/elecciones-celebradas/area-de-descargas/'),
    ('interior_candidate_zip', 'https://infoelectoral.interior.gob.es/estaticos/docxl/apliextr/04202305_MUNI.zip'),
)


def inspect(url: str, opener=urlopen) -> tuple[str, int | None, str, int]:
    try:
        with opener(Request(url, headers={'User-Agent':'FaroBDNS/1.0'}), timeout=20) as response:
            status = response.status
            preview = response.read(4096)
            folded = preview.decode('utf-8', errors='replace').casefold()
            state = 'maintenance' if 'mantenimiento' in folded else 'responded_unverified'
            return state, status, hashlib.sha256(preview).hexdigest(), len(preview)
    except HTTPError as error:
        return 'http_error', error.code, '', 0
    except (URLError, OSError, TimeoutError):
        return 'request_failed', None, '', 0


def record(db: sqlite3.Connection, attempts: list[tuple]) -> None:
    with db:
        db.execute('''CREATE TABLE IF NOT EXISTS term_source_attempt (
          source TEXT NOT NULL,url TEXT NOT NULL,attempted_at TEXT NOT NULL,status TEXT NOT NULL,
          http_status INTEGER,preview_sha256 TEXT NOT NULL,preview_bytes INTEGER NOT NULL)''')
        db.executemany('INSERT INTO term_source_attempt VALUES (?,?,?,?,?,?,?)',attempts)


def main() -> None:
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--db',type=Path,required=True)
    args=parser.parse_args()
    if not args.db.is_file(): parser.error('Database file does not exist')
    attempts=[]
    for name,url in SOURCES:
        state,http_status,digest,size=inspect(url)
        attempts.append((name,url,datetime.now(timezone.utc).isoformat(),state,http_status,digest,size))
        print(f'{name}: {state}' + (f' (HTTP {http_status})' if http_status else ''))
    with sqlite3.connect(args.db) as db: record(db,attempts)


if __name__ == '__main__': main()
