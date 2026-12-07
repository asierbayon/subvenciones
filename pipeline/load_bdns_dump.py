#!/usr/bin/env python3
"""Incorpora el volcado de asierbayon/bdns-dump a una copia de la base de Faro.

No reconstruye el índice desde cero: copia una base existente (con sus tablas
derivadas: contratos PLACSP, BORME, casos, descubrimiento…) y añade solo los
`id` de concesión y de convocatoria que todavía no están. Las filas ya
presentes no se modifican, así que el histórico de Jaime Obregón (2018 –
24/03/2022) y las personas físicas que hubiera se conservan tal cual.

Fuentes:
  legacy/juridicas_{1,2}.csv.gz      concesiones 2018 – 24/03/2022, sin cabecera
  legacy/convocatorias.csv.gz       convocatorias, sin cabecera
  data/concesiones/AAAA-MM.csv.gz   concesiones de la API, con cabecera
  data/.work/AAAA-MM-DD.csv.gz      días del mes en curso, sin cabecera
  data/convocatorias/*.csv.gz       convocatorias de la API, con cabecera

La API codifica el organismo como nivel1 ∈ {ESTADO, AUTONOMICA, LOCAL, OTROS},
nivel2, nivel3. En el volcado de Jaime, autonómicas y locales guardan la
comunidad o el municipio en «administración» y el órgano en «departamento».
Para AUTONOMICA y LOCAL se desplaza: administración=nivel2, departamento=nivel3,
órgano vacío. ESTADO y OTROS conservan la terna.

Solo biblioteca estándar. Uso:

  python3 pipeline/load_bdns_dump.py \
      --source-db /opt/faro-deployments/discovery-20261202/bdns.sqlite \
      --dest /opt/faro-deployments/bdns-20261207/data/bdns.sqlite \
      --dump /opt/bdns-dump
"""
from __future__ import annotations

import argparse
import csv
import gzip
import sqlite3
import sys
import time
from datetime import datetime
from pathlib import Path

try:
    from . import build_index as index
except ImportError:
    import build_index as index

csv.field_size_limit(10_000_000)
BATCH = 5000


def log(message: str) -> None:
    print(f"{datetime.now().strftime('%Y-%m-%d %H:%M:%S')} {message}", flush=True)


def norm_text(value: str) -> str:
    return " ".join((value or "").replace("\xa0", " ").split())


def parse_any_date(value: str) -> str | None:
    text = (value or "").strip()
    if len(text) >= 10 and text[4] == "-" and text[7] == "-":
        try:
            parsed = datetime.strptime(text[:10], "%Y-%m-%d")
        except ValueError:
            return None
        if parsed.year < 1990 or parsed.year > 2100:
            return None
        return parsed.strftime("%Y-%m-%d")
    return index.parse_date(text)


def map_api_org(nivel1: str, nivel2: str, nivel3: str) -> tuple[str, str, str]:
    n1, n2, n3 = norm_text(nivel1), norm_text(nivel2), norm_text(nivel3)
    if n1 in ("AUTONOMICA", "LOCAL"):
        return n2, n3, ""
    return n1, n2, n3


def open_rows(path: Path):
    handle = gzip.open(path, "rt", encoding="utf-8", errors="replace", newline="")
    reader = csv.reader(handle)
    return handle, reader


def is_header(row: list[str]) -> bool:
    return bool(row) and row[0].strip().lower() == "id"


class Lookups:
    def __init__(self, connection: sqlite3.Connection, geo: index.Geo) -> None:
        self.connection = connection
        self.geo = geo
        self.organismo: dict[tuple[str, str, str], int] = {}
        for oid, a, d, o in connection.execute(
            "SELECT id, administracion, departamento, organo FROM lut_organismo"
        ):
            self.organismo[(a or "", d or "", o or "")] = oid
        self.ccaa = {name: i for i, name in connection.execute("SELECT id, nombre FROM lut_ccaa")}
        self.sector = {name: i for i, name in connection.execute("SELECT id, nombre FROM lut_sector")}
        self.tipo = {name: i for i, name in connection.execute("SELECT id, nombre FROM lut_tipo")}
        self.instrumento = {
            slug: i for i, slug in connection.execute("SELECT id, slug FROM lut_instrumento")
        }
        self.persona = {
            key: i for i, key in connection.execute("SELECT id, ben_key FROM lut_persona")
        }

    def organismo_id(self, administracion: str, departamento: str, organo: str) -> int:
        administracion = index.clip(administracion, 300)
        departamento = index.clip(departamento, 300)
        organo = index.clip(organo, 300)
        key = (administracion, departamento, organo)
        found = self.organismo.get(key)
        if found is not None:
            return found
        organismo = index.organismo_de(administracion, departamento, organo)
        cursor = self.connection.execute(
            """
            INSERT INTO lut_organismo (
              administracion, departamento, organo, organismo, organismo_norm
            ) VALUES (?,?,?,?,?)
            """,
            (administracion, departamento, organo, organismo, index.fold(organismo)),
        )
        found = int(cursor.lastrowid)
        self.organismo[key] = found
        return found

    def label_id(self, cache: dict[str, int], table: str, nombre: str) -> int:
        found = cache.get(nombre)
        if found is not None:
            return found
        cursor = self.connection.execute(f"INSERT INTO {table} (nombre) VALUES (?)", (nombre,))
        found = int(cursor.lastrowid)
        cache[nombre] = found
        return found

    def instrumento_id(self, nombre: str, slug: str) -> int:
        found = self.instrumento.get(slug)
        if found is not None:
            return found
        cursor = self.connection.execute(
            "INSERT INTO lut_instrumento (nombre, slug) VALUES (?, ?)",
            (nombre, slug),
        )
        found = int(cursor.lastrowid)
        self.instrumento[slug] = found
        return found

    def persona_id(self, nif: str, nombre: str, nombre_norm: str, tipo: str, ben_key: str) -> int:
        found = self.persona.get(ben_key)
        if found is not None:
            return found
        cursor = self.connection.execute(
            """
            INSERT INTO lut_persona (ben_key, nif, nombre, nombre_norm, tipo)
            VALUES (?,?,?,?,?)
            """,
            (ben_key, nif, nombre, nombre_norm, tipo),
        )
        found = int(cursor.lastrowid)
        self.persona[ben_key] = found
        return found


def backup_database(source: Path, dest: Path) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    if dest.exists():
        raise SystemExit(f"El destino ya existe, no lo sobrescribo: {dest}")
    log(f"Copiando {source} -> {dest}")
    src = sqlite3.connect(f"file:{source}?mode=ro", uri=True)
    dst = sqlite3.connect(dest)
    try:
        src.backup(dst, pages=4096)
        dst.execute("PRAGMA wal_checkpoint(TRUNCATE)")
    finally:
        dst.close()
        src.close()
    log(f"Copia lista ({dest.stat().st_size / 1e9:.2f} GB)")


CONC_SQL = """
    INSERT OR IGNORE INTO concesion (
      id, id_convocatoria, organismo_id, aplicacion, fecha, anio,
      persona_id, tipo_id, importe, instrumento_id, ayuda_equivalente,
      ccaa_id, sector_id, beneficiario_id
    ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)
"""

CONV_SQL = """
    INSERT OR IGNORE INTO convocatoria (
      id, codigo_bdns, mrr, organismo_id, fecha, anio, titulo, titulo_cooficial,
      url_bases, ccaa_id, sector_id
    ) VALUES (?,?,?,?,?,?,?,?,?,?,?)
"""


def flush(connection: sqlite3.Connection, sql: str, batch: list[tuple]) -> int:
    if not batch:
        return 0
    before = connection.total_changes
    connection.executemany(sql, batch)
    added = connection.total_changes - before
    batch.clear()
    return added


def load_concesiones(connection: sqlite3.Connection, lookups: Lookups, paths: list[tuple[Path, str]]) -> None:
    batch: list[tuple] = []
    for path, kind in paths:
        if not path.is_file():
            raise SystemExit(f"Falta {path}")
        read = added = skipped = 0
        handle, reader = open_rows(path)
        try:
            for row in reader:
                if is_header(row):
                    continue
                if kind == "legacy":
                    if len(row) < 13:
                        skipped += 1
                        continue
                    try:
                        row_id = int(row[0])
                        id_conv = int(row[1]) if row[1].strip() else None
                    except ValueError:
                        skipped += 1
                        continue
                    administracion, departamento, organo = row[2], row[3], row[4]
                    titulo = row[5]
                    aplicacion = index.clip(row[7], 200)
                    fecha = parse_any_date(row[8])
                    beneficiario = row[9]
                    importe = index.parse_amount(row[10])
                    instrumento_raw = row[11]
                    ayuda = index.parse_amount(row[12])
                else:
                    if len(row) < 13:
                        skipped += 1
                        continue
                    # API columns by position, header already skipped when present.
                    try:
                        row_id = int(row[0])
                        id_conv = int(row[2]) if row[2].strip() else None
                    except ValueError:
                        skipped += 1
                        continue
                    administracion, departamento, organo = map_api_org(row[12], row[13], row[14] if len(row) > 14 else "")
                    titulo = row[18] if len(row) > 18 else ""
                    aplicacion = ""
                    fecha = parse_any_date(row[4])
                    beneficiario = row[6]
                    importe = index.parse_amount(row[10])
                    instrumento_raw = row[9]
                    ayuda = index.parse_amount(row[11])
                read += 1
                nif, nombre_norm, display, tipo, ben_key = index.split_beneficiario(beneficiario)
                persona = lookups.persona_id(nif, display, nombre_norm, tipo, ben_key)
                instrumento = index.clean_instrumento(instrumento_raw)
                slug = index.instrumento_slug(instrumento_raw)
                anio = int(fecha[:4]) if fecha else None
                ccaa = lookups.geo.locate(administracion, departamento)
                sector = index.classify_sector(index.fold(titulo))
                batch.append(
                    (
                        row_id,
                        id_conv,
                        lookups.organismo_id(administracion, departamento, organo),
                        aplicacion,
                        fecha,
                        anio,
                        persona,
                        lookups.label_id(lookups.tipo, "lut_tipo", tipo),
                        importe,
                        lookups.instrumento_id(instrumento, slug),
                        ayuda,
                        lookups.label_id(lookups.ccaa, "lut_ccaa", ccaa),
                        lookups.label_id(lookups.sector, "lut_sector", sector),
                        persona,
                    )
                )
                if len(batch) >= BATCH:
                    added += flush(connection, CONC_SQL, batch)
                    if read % 200000 < BATCH:
                        connection.commit()
                        log(f"  {path.name}: leídas {read}, nuevas {added}")
        finally:
            handle.close()
        added += flush(connection, CONC_SQL, batch)
        connection.commit()
        log(f"{path.name}: leídas {read}, nuevas {added}, omitidas {skipped}")


def load_convocatorias(connection: sqlite3.Connection, lookups: Lookups, paths: list[tuple[Path, str]]) -> None:
    batch: list[tuple] = []
    for path, kind in paths:
        if not path.is_file():
            raise SystemExit(f"Falta {path}")
        read = added = skipped = 0
        handle, reader = open_rows(path)
        try:
            for row in reader:
                if is_header(row):
                    continue
                try:
                    row_id = int(row[0])
                except (ValueError, IndexError):
                    skipped += 1
                    continue
                if kind == "legacy":
                    if len(row) < 9:
                        skipped += 1
                        continue
                    codigo = index.clip(row[1], 40)
                    mrr = 1 if index.fold(row[2]) == "SI" else 0
                    administracion, departamento, organo = row[3], row[4], row[5]
                    fecha = parse_any_date(row[6])
                    titulo = index.clip(row[7])
                    url = index.clip(row[8], 1000)
                    cooficial = index.clip(row[9], 2000) if len(row) > 9 else ""
                else:
                    if len(row) < 8:
                        skipped += 1
                        continue
                    codigo = index.clip(row[1], 40)
                    mrr = 1 if str(row[5]).strip() in ("1", "SI", "Sí", "si") else 0
                    administracion, departamento, organo = map_api_org(
                        row[6], row[7], row[8] if len(row) > 8 else ""
                    )
                    fecha = parse_any_date(row[4])
                    titulo = index.clip(row[2])
                    cooficial = index.clip(row[3], 2000)
                    url = ""
                read += 1
                anio = int(fecha[:4]) if fecha else None
                titulo_norm = index.fold(titulo)
                ccaa = lookups.geo.locate(administracion, departamento)
                sector = index.classify_sector(titulo_norm)
                batch.append(
                    (
                        row_id,
                        codigo,
                        mrr,
                        lookups.organismo_id(administracion, departamento, organo),
                        fecha,
                        anio,
                        titulo,
                        cooficial,
                        url,
                        lookups.label_id(lookups.ccaa, "lut_ccaa", ccaa),
                        lookups.label_id(lookups.sector, "lut_sector", sector),
                    )
                )
                if len(batch) >= BATCH:
                    added_now = flush(connection, CONV_SQL, batch)
                    added += added_now
        finally:
            handle.close()
        added += flush(connection, CONV_SQL, batch)
        connection.commit()
        log(f"{path.name}: convocatorias leídas {read}, nuevas {added}, omitidas {skipped}")


def sync_beneficiarios(connection: sqlite3.Connection) -> None:
    log("Sincronizando beneficiarios nuevos")
    connection.execute(
        """
        INSERT INTO beneficiario (id, persona_id, tipo_id, n_concesiones, importe_total)
        SELECT p.id, p.id, t.id, 0, 0
        FROM lut_persona p
        JOIN lut_tipo t ON t.nombre = p.tipo
        WHERE NOT EXISTS (
          SELECT 1 FROM beneficiario b WHERE b.persona_id = p.id
        )
        """
    )
    connection.execute(
        """
        UPDATE concesion
        SET beneficiario_id = persona_id
        WHERE beneficiario_id IS NULL
        """
    )
    # External-content FTS: add beneficiaries that are not indexed yet.
    connection.execute("INSERT INTO ben_fts(ben_fts) VALUES('rebuild')")
    connection.commit()


def sync_conv_fts(connection: sqlite3.Connection) -> None:
    log("Reconstruyendo el índice de búsqueda de convocatorias")
    connection.execute("INSERT INTO conv_fts(conv_fts) VALUES('rebuild')")
    connection.commit()


def collect_sources(dump: Path) -> tuple[list[tuple[Path, str]], list[tuple[Path, str]]]:
    concesiones: list[tuple[Path, str]] = []
    for name in ("juridicas_1.csv.gz", "juridicas_2.csv.gz"):
        concesiones.append((dump / "legacy" / name, "legacy"))
    for path in sorted((dump / "data" / "concesiones").glob("*.csv.gz")):
        concesiones.append((path, "api"))
    work = dump / "data" / ".work"
    if work.is_dir():
        for path in sorted(work.glob("*.csv.gz")):
            concesiones.append((path, "api"))
    convocatorias: list[tuple[Path, str]] = [(dump / "legacy" / "convocatorias.csv.gz", "legacy")]
    for path in sorted((dump / "data" / "convocatorias").glob("*.csv.gz")):
        convocatorias.append((path, "api"))
    return concesiones, convocatorias


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source-db", type=Path, required=True)
    parser.add_argument("--dest", type=Path, required=True)
    parser.add_argument("--dump", type=Path, required=True)
    parser.add_argument("--skip-copy", action="store_true", help="Usa --dest si ya es una copia")
    args = parser.parse_args()
    if not args.source_db.is_file():
        raise SystemExit(f"No existe la base de origen: {args.source_db}")
    if not args.skip_copy:
        backup_database(args.source_db, args.dest)
    elif not args.dest.is_file():
        raise SystemExit(f"No existe el destino: {args.dest}")

    connection = sqlite3.connect(args.dest)
    connection.execute("PRAGMA busy_timeout=8000")
    connection.execute("PRAGMA temp_store=FILE")
    connection.execute("PRAGMA cache_size=-64000")
    connection.execute("PRAGMA synchronous=NORMAL")
    geo = index.Geo(index.VENDOR_MUNICIPIOS)
    lookups = Lookups(connection, geo)
    concesiones, convocatorias = collect_sources(args.dump)
    started = time.time()
    load_convocatorias(connection, lookups, convocatorias)
    load_concesiones(connection, lookups, concesiones)
    sync_beneficiarios(connection)
    sync_conv_fts(connection)
    connection.execute(
        """
        INSERT INTO meta(key, value) VALUES ('dump_merged_at', ?)
        ON CONFLICT(key) DO UPDATE SET value=excluded.value
        """,
        (datetime.now().strftime("%Y-%m-%dT%H:%M:%SZ"),),
    )
    connection.commit()
    connection.close()
    log(f"Carga terminada en {time.time() - started:.0f} s")


if __name__ == "__main__":
    main()
