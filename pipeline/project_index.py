#!/usr/bin/env python3
"""Indexa convocatorias por temas y lugares a partir de la copia local de la BDNS."""

from __future__ import annotations

import argparse
import csv
import gzip
import hashlib
import json
import sqlite3
from collections import Counter
from contextlib import closing
from pathlib import Path

if __package__:
    from .build_index import fold
    from .project_patterns import classify
else:
    from build_index import fold
    from project_patterns import classify


API_HEADER = (
    "id codConcesion idConvocatoria numeroConvocatoria fechaConcesion fechaAlta beneficiario "
    "nif nombre instrumento importe ayudaEquivalente nivel1 nivel2 nivel3 codigoInvente "
    "idPersona tieneProyecto convocatoria descripcionCooficial urlBR"
).split()


def scope_ids(path: Path, expected_hash: str) -> set[int]:
    with path.open("rb") as stream:
        digest = hashlib.sha256()
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(block)
    if digest.hexdigest() != expected_hash:
        raise ValueError(f"SHA-256 incorrecto: {path}")
    seen = set()
    with gzip.open(path, "rt", encoding="utf-8", newline="") as stream:
        reader = csv.reader(stream, strict=True)
        if next(reader, None) != API_HEADER:
            raise ValueError(f"{path}: cabecera desconocida")
        for row in reader:
            if len(row) != len(API_HEADER) or not row[0].isdigit():
                raise ValueError(f"{path}:{reader.line_num}: estructura no válida")
            grant_id = int(row[0])
            if grant_id in seen:
                raise ValueError(f"{path}: concesión repetida {grant_id}")
            seen.add(grant_id)
    return seen


def official_ids(db: sqlite3.Connection, dump: Path) -> set[int]:
    """Recupera solo las concesiones de finalidad 20 de consultas ya importadas."""
    if not db.execute("SELECT 1 FROM sqlite_master WHERE name='bdns_scope'").fetchone():
        return set()
    ids = set()
    for name, checked, total, kept in db.execute(
        "SELECT file,checked_at,total,kept FROM bdns_scope WHERE purpose=20"
    ):
        if Path(name).name != name or not name.endswith(".csv.gz") or not name.startswith(checked[:10]):
            raise ValueError(f"Fichero de finalidad 20 no válido: {name}")
        path = dump / "data/scopes" / name
        info = json.loads(path.with_suffix("").with_suffix(".json").read_text(encoding="utf-8"))
        if (info["finalidad"], info["checked_at"], info["total"], info["filas"]) != (
            20,
            checked,
            total,
            kept,
        ):
            raise ValueError(f"{path}: la consulta no coincide con la importada")
        seen = scope_ids(path, info["sha256"])
        if len(seen) != kept:
            raise ValueError(f"{path}: recuento de concesiones incorrecto")
        ids.update(seen)
    return ids


def _official_by_call(db: sqlite3.Connection, ids: set[int]) -> Counter[int]:
    """Resuelve por clave primaria incluso si otra fuente actualizó la concesión."""
    counts = Counter()
    ordered = sorted(ids)
    for start in range(0, len(ordered), 500):
        batch = ordered[start : start + 500]
        placeholders = ",".join("?" for _ in batch)
        rows = db.execute(
            f"""SELECT id_convocatoria FROM main.concesiones
                WHERE id IN ({placeholders}) AND instrumento_slug='subvencion'""",
            batch,
        )
        counts.update(call_id for (call_id,) in rows if call_id is not None)
    return counts


# Con la convocatoria ya seleccionada, SQLite consulta idx_con_conv. La vista
# conserva los IDs distintos y resuelve el nombre observado de cada beneficiario.
_TOTALS = """
    SELECT count(*), count(DISTINCT beneficiario_id),
           CASE WHEN count(importe)=count(*) THEN sum(CAST(round(importe*100) AS INTEGER)) END,
           max(fecha), group_concat(DISTINCT beneficiario_nombre)
    FROM main.concesiones WHERE id_convocatoria=? AND instrumento_slug='subvencion'
"""


def rebuild(db: sqlite3.Connection, official_ids: set[int]) -> int:
    """Recalcula el índice en la transacción del llamante, sin confirmar cambios."""
    built = db.execute("SELECT value FROM meta WHERE key='built_at'").fetchone()
    if not built or not built[0]:
        raise ValueError("La copia BDNS carece de fecha de generación")
    official = _official_by_call(db, official_ids)
    db.execute("DELETE FROM meta WHERE key='project_index_v1'")
    db.execute("DROP TABLE IF EXISTS project_call")
    db.execute("""CREATE TABLE project_call (
        call_id INTEGER PRIMARY KEY, basis TEXT NOT NULL, countries TEXT NOT NULL,
        topics TEXT NOT NULL, terms TEXT NOT NULL, search TEXT NOT NULL,
        grants INTEGER NOT NULL, recipients INTEGER NOT NULL, cents INTEGER,
        latest TEXT, official INTEGER NOT NULL)""")
    count = 0
    calls = db.execute("""SELECT id, codigo_bdns, titulo, titulo_cooficial, organo, organismo, n_concesiones
                          FROM convocatorias""")
    for cid, code, title, coofficial, body, agency, total in calls:
        title, coofficial = title or "", coofficial or ""
        authority = " ".join(filter(None, (body, agency)))
        matches = classify(title, coofficial, authority, official[cid] > 0)
        if not matches:
            continue
        grants, recipients, cents, latest, names = db.execute(_TOTALS, (cid,)).fetchone()
        if not grants and total:
            continue  # Solo avales u otros instrumentos. Una ficha sin registros sí se conserva.
        search = fold(" ".join((title, coofficial, authority, code or "", names or ""))).lower()
        db.execute(
            "INSERT INTO project_call VALUES(?,?,?,?,?,?,?,?,?,?,?)",
            (
                cid,
                matches["basis"],
                *(json.dumps(matches[key], ensure_ascii=False) for key in ("countries", "topics", "terms")),
                search,
                grants,
                recipients,
                cents,
                latest,
                official[cid],
            ),
        )
        count += 1
    db.execute("CREATE INDEX project_amount ON project_call(cents DESC,call_id)")
    db.execute("CREATE INDEX project_date ON project_call(latest DESC,call_id)")
    db.execute("INSERT INTO meta(key,value) VALUES('project_index_v1',?)", (built[0],))
    return count


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--db", type=Path, required=True, help="Copia de trabajo de la BDNS")
    parser.add_argument("--dump", type=Path, default=Path(__file__).resolve().parents[2] / "bdns-dump")
    args = parser.parse_args()
    with closing(sqlite3.connect(args.db.resolve().as_uri() + "?mode=rw", uri=True, timeout=8)) as db, db:
        db.execute("PRAGMA cache_size=-128000")
        db.execute("BEGIN IMMEDIATE")
        count = rebuild(db, official_ids(db, args.dump))
    print(f"Convocatorias indexadas: {count}")


if __name__ == "__main__":
    main()
