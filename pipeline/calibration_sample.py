#!/usr/bin/env python3
"""Export a reproducible stratified review sample, without treating unflagged as negatives."""
from __future__ import annotations

import argparse
import csv
import hashlib
import heapq
import json
import math
import os
import sqlite3
import tempfile
from collections import Counter, defaultdict
from pathlib import Path

try:
    from .official_sources import classify_id
except ImportError:
    from official_sources import classify_id

OUTCOMES = ('needs_review', 'documented', 'legitimate_explanation', 'identity_mismatch', 'insufficient_evidence')


def sample(db: sqlite3.Connection, seed: str, per_stratum: int) -> tuple[list[dict], dict]:
    if per_stratum < 1:
        raise ValueError('per-stratum must be positive')
    meta = dict(db.execute("SELECT key,value FROM meta WHERE key IN ('source_record_policy','source_record_migrated_at','detectors_stale','detector_generation','case_detector_generation','case_projection_version','case_projection_at','case_projection_sources','case_procurement_lead_revision','built_at')"))
    if meta.get('source_record_policy') != 'distinct_id_v1' or meta.get('detectors_stale') != '0' or not meta.get('detector_generation') or meta.get('case_detector_generation') != meta['detector_generation'] or meta.get('case_projection_version') != 'authority-year-case-v3':
        raise ValueError('A current distinct-ID case projection is required')
    if db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='placsp_meta'").fetchone():
        placsp = dict(db.execute("SELECT key,value FROM placsp_meta WHERE key IN ('generado','procurement_legacy_lead_source_generation','procurement_legacy_lead_revision')"))
        revision = placsp.get('procurement_legacy_lead_revision', '')
        if revision != meta.get('case_procurement_lead_revision', '') or (revision and (not placsp.get('generado') or placsp.get('generado') != placsp.get('procurement_legacy_lead_source_generation'))):
            raise ValueError('Procurement leads or case projection are stale')
        meta['placsp_lead_source_generation'] = placsp.get('procurement_legacy_lead_source_generation', '')
    # Case evidence is tied to actual grant IDs; aggregate before joining so each grant counts once.
    db.execute('DROP TABLE IF EXISTS temp.sample_flags')
    db.execute('CREATE TEMP TABLE sample_flags AS SELECT concesion_id, group_concat(detector, ",") AS detectors FROM (SELECT DISTINCT concesion_id, detector FROM case_evidence WHERE concesion_id > 0 ORDER BY concesion_id, detector) GROUP BY concesion_id')
    db.execute('CREATE UNIQUE INDEX temp.sample_flags_id ON sample_flags(concesion_id)')
    counts: Counter[tuple[str, str, str, str]] = Counter()
    chosen: dict[tuple[str, str, str, str], list[tuple[int, int, dict]]] = defaultdict(list)
    rows = db.execute('''SELECT c.id,c.fecha,c.anio,c.importe,p.nif,COALESCE(f.detectors,'')
        FROM concesion c JOIN lut_persona p ON p.id=c.persona_id
        JOIN lut_instrumento i ON i.id=c.instrumento_id AND i.slug='subvencion'
        LEFT JOIN sample_flags f ON f.concesion_id=c.id''')
    for grant_id, day, year, amount, nif, detectors in rows:
        if classify_id(nif)[1] != 'corporate' or amount is None or not math.isfinite(amount) or amount < 0:
            continue
        band = '<10000' if amount < 10000 else '10000-99999' if amount < 100000 else '100000-999999' if amount < 1000000 else '>=1000000'
        flag = 'flagged' if detectors else 'unflagged'
        stratum = (flag, detectors or 'none', str(year or 'unknown'), band)
        counts[stratum] += 1
        rank = int.from_bytes(hashlib.sha256(f'{seed}\0{grant_id}'.encode()).digest(), 'big')
        record = {'grant_id': grant_id, 'date': day or '', 'amount_eur': amount, 'flag': flag,
                  'detectors': detectors, 'year': year or '', 'amount_band_eur': band,
                  'source_url': f'/concesiones/{grant_id}', 'outcome': 'needs_review', 'notes': ''}
        heap = chosen[stratum]
        item = (-rank, grant_id, record)
        if len(heap) < per_stratum:
            heapq.heappush(heap, item)
        elif item > heap[0]:
            heapq.heapreplace(heap, item)
    selected = [entry[2] for group in sorted(chosen) for entry in sorted(chosen[group], reverse=True)]
    source_files = dict(db.execute('SELECT archivo,sha256 FROM fuente_observacion')) if db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='fuente_observacion'").fetchone() else {}
    info = {'sampler_version': 'sha256-stratified-v1', 'seed': seed, 'per_stratum': per_stratum, 'source': meta, 'source_files_sha256': source_files,
            'population': 'Distinct source grant IDs with a valid corporate NIF, nonnegative amount and subsidy instrument in the historical BDNS snapshot.',
            'flag_definition': 'A grant has one or more rows in the current case evidence projection.',
            'caveats': 'Unflagged does not mean negative; source coverage and detector eligibility vary. Standalone procurement cases without a grant are outside this sample. 2022 is partial. No accuracy rate can be inferred without adjudicated labels and sampling weights.',
            'outcomes': OUTCOMES,
            'strata': [{'flag': key[0], 'detectors': key[1], 'year': key[2], 'amount_band_eur': key[3], 'population': count, 'sampled': len(chosen[key])} for key, count in sorted(counts.items())]}
    return selected, info


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--db', required=True, type=Path)
    parser.add_argument('--output', required=True, type=Path)
    parser.add_argument('--seed', required=True)
    parser.add_argument('--per-stratum', type=int, default=10)
    args = parser.parse_args()
    db = sqlite3.connect(f'file:{args.db.resolve()}?mode=ro', uri=True)
    try:
        rows, metadata = sample(db, args.seed, args.per_stratum)
    finally:
        db.close()
    fields = ['grant_id', 'date', 'amount_eur', 'flag', 'detectors', 'year', 'amount_band_eur', 'source_url', 'outcome', 'notes']
    meta_path = args.output.with_suffix(args.output.suffix + '.metadata.json')
    if args.output.exists() or meta_path.exists():
        raise FileExistsError('Output or metadata already exists; use a new path to preserve reviewed notes')
    temp_paths = []
    published_meta = False
    try:
        with tempfile.NamedTemporaryFile(mode='w', encoding='utf-8', newline='', dir=args.output.parent, delete=False) as output:
            temp_paths.append(Path(output.name))
            writer = csv.DictWriter(output, fieldnames=fields)
            writer.writeheader()
            writer.writerows(rows)
        with tempfile.NamedTemporaryFile(mode='w', encoding='utf-8', dir=args.output.parent, delete=False) as output:
            temp_paths.append(Path(output.name))
            output.write(json.dumps(metadata, ensure_ascii=False, indent=2) + '\n')
        os.link(temp_paths[1], meta_path)
        published_meta = True
        os.link(temp_paths[0], args.output)
    except Exception:
        if published_meta:
            meta_path.unlink(missing_ok=True)
        raise
    finally:
        for path in temp_paths:
            path.unlink(missing_ok=True)


if __name__ == '__main__':
    main()
