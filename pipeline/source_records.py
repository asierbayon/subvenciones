#!/usr/bin/env python3
"""Restore distinct source IDs and preserve each CSV observation.

The observation hash is SHA-256 of compact UTF-8 JSON for the parsed CSV row,
not a hash of the physical line. The file hash is over the original gzip bytes.
Run only against a reviewed offline copy: --db PATH --rawdir PATH. One explicit
transaction publishes aliases, observations, views, aggregates and stale flags.
"""
from __future__ import annotations

import argparse
import csv
import hashlib
import json
import sqlite3
import time
from pathlib import Path

try:
    from . import build_index as index
except ImportError:
    import build_index as index

FILES = ("juridicas_1.csv.gz", "juridicas_2.csv.gz")


def digest_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for block in iter(lambda: f.read(1024 * 1024), b""):
            h.update(block)
    return h.hexdigest()


def json_bytes(row: list[str]) -> bytes:
    return json.dumps(row, ensure_ascii=False, separators=(",", ":")).encode("utf-8")


def restore(connection: sqlite3.Connection, rawdir: Path) -> None:
    """Run inside the caller's transaction; failure leaves no partial changes."""
    for name in FILES:
        if not (rawdir / name).is_file():
            raise ValueError(f"Missing source: {rawdir / name}")
    for table in ("concesion_alias", "beneficiario_alias", "concesion_observacion", "fuente_observacion", "concesion_observacion_conflicto"):
        connection.execute(f"DROP TABLE IF EXISTS {table}")
    connection.execute("CREATE TABLE fuente_observacion (archivo TEXT PRIMARY KEY, sha256 TEXT NOT NULL)")
    connection.execute("""CREATE TABLE concesion_observacion (
        archivo TEXT NOT NULL, ordinal INTEGER NOT NULL, concesion_id INTEGER NOT NULL,
        sha256 TEXT NOT NULL, contenido_sha256 TEXT NOT NULL, fila_json TEXT NOT NULL,
        nombre TEXT NOT NULL, nombre_norm TEXT NOT NULL, ben_key TEXT NOT NULL, fecha TEXT,
        PRIMARY KEY(archivo, ordinal)) WITHOUT ROWID""")
    connection.execute("CREATE INDEX idx_observacion_concesion ON concesion_observacion(concesion_id)")
    connection.execute("""CREATE TABLE concesion_alias (
        concesion_id INTEGER PRIMARY KEY, nombre TEXT NOT NULL, nombre_norm TEXT NOT NULL, ben_key TEXT NOT NULL)""")
    connection.execute("""CREATE TEMP TABLE source_expected (
        id INTEGER PRIMARY KEY, convocatoria INTEGER, administracion TEXT, departamento TEXT, organo TEXT,
        aplicacion TEXT, fecha TEXT, importe REAL, instrumento TEXT, ayuda REAL)""")
    insert_obs = "INSERT INTO concesion_observacion VALUES (?,?,?,?,?,?,?,?,?,?)"
    insert_expected = "INSERT OR REPLACE INTO source_expected VALUES (?,?,?,?,?,?,?,?,?,?)"
    insert_alias = "INSERT OR REPLACE INTO concesion_alias VALUES (?,?,?,?)"
    count = 0
    csv.field_size_limit(10_000_000)
    for name in FILES:
        path = rawdir / name
        connection.execute("INSERT INTO fuente_observacion VALUES (?, ?)", (name, digest_file(path)))
        handle, reader = index.open_csv(path)
        observations = []
        aliases = []
        expected = []
        try:
            for ordinal, row in enumerate(reader, 1):
                if len(row) < 13:
                    continue
                try:
                    grant_id = int(row[0])
                    if row[1].strip():
                        int(row[1])
                except ValueError:
                    continue
                _, norm, display, _, ben_key = index.split_beneficiario(row[9])
                encoded = json_bytes(row)
                # Columns 15 onward are scrape metadata in these source files.
                content = json_bytes(row[:15])
                observations.append((name, ordinal, grant_id, hashlib.sha256(encoded).hexdigest(), hashlib.sha256(content).hexdigest(), encoded.decode("utf-8"), display, norm, ben_key, index.parse_date(row[8])))
                aliases.append((grant_id, display, norm, ben_key))
                expected.append((grant_id, int(row[1]) if row[1].strip() else None,
                    index.clip(row[2],300), index.clip(row[3],300), index.clip(row[4],300),
                    index.clip(row[7],200), index.parse_date(row[8]), index.parse_amount(row[10]),
                    index.instrumento_slug(row[11]), index.parse_amount(row[12])))
                if len(observations) >= 5000:
                    connection.executemany(insert_obs, observations)
                    connection.executemany(insert_alias, aliases)
                    connection.executemany(insert_expected, expected)
                    count += len(observations)
                    observations.clear()
                    aliases.clear()
                    expected.clear()
            if observations:
                connection.executemany(insert_obs, observations)
                connection.executemany(insert_alias, aliases)
                connection.executemany(insert_expected, expected)
                count += len(observations)
        finally:
            handle.close()
        index.log(f"Observaciones leídas: {count} ({name})")
    # This migration only supports the exact input used to build the index.
    missing = connection.execute("SELECT COUNT(*) FROM concesion c LEFT JOIN concesion_alias a ON a.concesion_id=c.id WHERE a.concesion_id IS NULL").fetchone()[0]
    unexpected = connection.execute("SELECT COUNT(*) FROM concesion_alias a LEFT JOIN concesion c ON c.id=a.concesion_id WHERE c.id IS NULL").fetchone()[0]
    mismatch = connection.execute("SELECT COUNT(*) FROM concesion c JOIN concesion_alias a ON a.concesion_id=c.id JOIN lut_persona p ON p.id=c.persona_id WHERE a.ben_key != p.ben_key").fetchone()[0]
    fields_mismatch = connection.execute("""SELECT COUNT(*) FROM concesion c
        JOIN source_expected e ON e.id=c.id JOIN lut_organismo o ON o.id=c.organismo_id
        JOIN lut_instrumento i ON i.id=c.instrumento_id
        WHERE c.id_convocatoria IS NOT e.convocatoria OR o.administracion IS NOT e.administracion
          OR o.departamento IS NOT e.departamento OR o.organo IS NOT e.organo
          OR c.aplicacion IS NOT e.aplicacion OR c.fecha IS NOT e.fecha OR c.importe IS NOT e.importe
          OR i.slug IS NOT e.instrumento OR c.ayuda_equivalente IS NOT e.ayuda""").fetchone()[0]
    if missing or unexpected or mismatch or fields_mismatch:
        raise ValueError(f"Sources do not match indexed grants: missing={missing}, unexpected={unexpected}, identity mismatch={mismatch}, fields mismatch={fields_mismatch}")
    connection.execute("DROP TABLE source_expected")
    connection.execute("""CREATE TABLE concesion_observacion_conflicto AS
        SELECT concesion_id, COUNT(*) AS observaciones, COUNT(DISTINCT contenido_sha256) AS versiones
        FROM concesion_observacion GROUP BY concesion_id HAVING COUNT(DISTINCT contenido_sha256) > 1""")
    connection.execute("CREATE UNIQUE INDEX idx_observacion_conflicto ON concesion_observacion_conflicto(concesion_id)")
    connection.execute("""CREATE TABLE beneficiario_alias AS
        SELECT c.persona_id, a.nombre, a.nombre_norm, COUNT(DISTINCT c.id) AS n_concesiones,
               MIN(a.fecha) AS fecha_min, MAX(a.fecha) AS fecha_max
        FROM concesion_observacion a JOIN concesion c ON c.id = a.concesion_id
        JOIN lut_persona p ON p.id=c.persona_id AND p.ben_key=a.ben_key
        GROUP BY c.persona_id, a.nombre, a.nombre_norm""")
    connection.execute("CREATE INDEX idx_beneficiario_alias_persona ON beneficiario_alias(persona_id)")
    # One spelling per source ID, deterministically choose the most frequent spelling.
    connection.execute("""UPDATE lut_persona SET nombre = (
        SELECT a.nombre FROM beneficiario_alias a WHERE a.persona_id=lut_persona.id
        ORDER BY a.n_concesiones DESC, a.nombre COLLATE BINARY ASC LIMIT 1),
        nombre_norm = (SELECT a.nombre_norm FROM beneficiario_alias a WHERE a.persona_id=lut_persona.id
        ORDER BY a.n_concesiones DESC, a.nombre COLLATE BINARY ASC LIMIT 1)
        WHERE EXISTS (SELECT 1 FROM beneficiario_alias a WHERE a.persona_id=lut_persona.id)""")
    index.reinstall_sum_views(connection)
    index.mark_duplicates(connection)
    connection.execute("INSERT INTO ben_fts(ben_fts) VALUES('delete-all')")
    connection.execute("""INSERT INTO ben_fts(rowid, nombre, nif)
        SELECT b.id, COALESCE((SELECT group_concat(a.nombre_norm, ' ') FROM beneficiario_alias a
               WHERE a.persona_id=b.persona_id), p.nombre_norm), p.nif
        FROM beneficiario b JOIN lut_persona p ON p.id=b.persona_id""")
    index.refresh_published_totals(connection)
    for key, value in (("source_record_policy", "distinct_id_v1"),
                       ("source_observations", str(count)),
                       ("source_conflicts", str(connection.execute("SELECT COUNT(*) FROM concesion_observacion_conflicto").fetchone()[0])),
                       ("detectors_stale", "1"),
                       ("source_record_migrated_at", time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()))):
        connection.execute("INSERT INTO meta(key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value", (key, value))


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--db", required=True, type=Path)
    parser.add_argument("--rawdir", required=True, type=Path)
    args = parser.parse_args()
    if not args.db.is_file():
        parser.error("--db must name an existing offline database")
    connection = sqlite3.connect(args.db)
    connection.execute("PRAGMA busy_timeout=8000")
    connection.execute("PRAGMA temp_store=FILE")
    try:
        connection.execute("BEGIN IMMEDIATE")
        restore(connection, args.rawdir)
        connection.commit()
    except BaseException:
        connection.rollback()
        raise
    finally:
        connection.close()

if __name__ == "__main__":
    main()
