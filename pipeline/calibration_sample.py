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
    db.execute('SAVEPOINT calibration_snapshot')
    try:
        result=_sample(db,seed,per_stratum)
        db.execute('RELEASE calibration_snapshot')
        return result
    except Exception:
        db.execute('ROLLBACK TO calibration_snapshot')
        db.execute('RELEASE calibration_snapshot')
        raise


def _sample(db: sqlite3.Connection, seed: str, per_stratum: int) -> tuple[list[dict], dict]:
    if per_stratum < 1:
        raise ValueError('per-stratum must be positive')
    meta = dict(db.execute("SELECT key,value FROM meta WHERE key IN ('source_record_policy','source_record_migrated_at','detectors_stale','detector_generation','case_detector_generation','case_projection_version','case_projection_at','case_projection_sources','case_procurement_lead_revision','case_procurement_pattern_revision','built_at','programme_share_generation','programme_share_revision','case_programme_share_revision','registry_extinction_lead_detector_generation','registry_extinction_lead_revision','registry_extinction_run_status','registry_extinction_recovery_scope','case_registry_extinction_revision','sanction_overlap_generation','sanction_overlap_revision','sanction_overlap_source_marker','sanction_overlap_status','case_sanction_overlap_revision','case_single_bidder_revision')"))
    if meta.get('source_record_policy') != 'distinct_id_v1' or meta.get('detectors_stale') != '0' or not meta.get('detector_generation') or meta.get('case_detector_generation') != meta['detector_generation'] or meta.get('case_projection_version') != 'authority-year-case-v3':
        raise ValueError('A current distinct-ID case projection is required')
    tables={row[0] for row in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
    def require_tables(names: set[str], label: str) -> None:
        if not names.issubset(tables): raise ValueError(f'{label} source tables are missing')
    placsp={}
    if 'placsp_meta' in tables:
        placsp = dict(db.execute("SELECT key,value FROM placsp_meta WHERE key IN ('generado','procurement_legacy_lead_source_generation','procurement_legacy_lead_revision','procurement_legacy_lead_version','procurement_pattern_source_generation','procurement_pattern_version','procurement_pattern_revision','single_bidder_source_generation','single_bidder_revision')"))
        revision = placsp.get('procurement_legacy_lead_revision', '')
        if revision != meta.get('case_procurement_lead_revision', '') or (revision and (placsp.get('procurement_legacy_lead_version') != 'title-dir3-90d-v2' or not placsp.get('generado') or placsp.get('generado') != placsp.get('procurement_legacy_lead_source_generation'))):
            raise ValueError('Procurement leads or case projection are stale')
        if revision: require_tables({'procurement_legacy_lead','procurement_legacy_lead_item','procurement_legacy_lead_window','procurement_legacy_lead_window_item','case_procurement_lead'},'Procurement lead')
        bidder=placsp.get('single_bidder_revision','')
        if bidder != meta.get('case_single_bidder_revision','') or (bidder and (not placsp.get('generado') or placsp.get('generado')!=placsp.get('single_bidder_source_generation'))):
            raise ValueError('Single-bidder cases are stale')
        if bidder: require_tables({'single_bidder_pattern','single_bidder_pattern_item','case_single_bidder'},'Single-bidder')
        cpv=placsp.get('procurement_pattern_revision','')
        if cpv != meta.get('case_procurement_pattern_revision','') or (cpv and (placsp.get('procurement_pattern_version') != 'minor-cpv-90d-v2' or not placsp.get('generado') or placsp.get('generado')!=placsp.get('procurement_pattern_source_generation'))):
            raise ValueError('CPV cases are stale')
        if cpv: require_tables({'procurement_pattern','procurement_pattern_item','procurement_pattern_window','procurement_pattern_window_item','case_procurement_pattern'},'CPV')
    elif meta.get('case_procurement_lead_revision') or meta.get('case_single_bidder_revision') or meta.get('case_procurement_pattern_revision'):
        raise ValueError('Procurement source metadata is missing')
    programme=meta.get('programme_share_revision','') if meta.get('programme_share_generation')==meta.get('detector_generation') else ''
    if programme != meta.get('case_programme_share_revision',''):
        raise ValueError('Programme cases are stale')
    if programme: require_tables({'programme_share','programme_share_item'},'Programme')
    status=meta.get('registry_extinction_run_status','')
    registry=meta.get('registry_extinction_lead_revision','') if status in ('evaluated','evaluated_bounded','bounded_partial') and meta.get('registry_extinction_lead_detector_generation')==meta.get('detector_generation') else ''
    if registry != meta.get('case_registry_extinction_revision',''):
        raise ValueError('Registry cases are stale')
    if registry: require_tables({'registry_extinction_lead'},'Registry')
    if status in ('evaluated_bounded','bounded_partial'):
        require_tables({'borme_recovery_scope','borme_recovery_scope_doc','borme_recovery_match','borme_recovery_snapshot'},'Bounded registry')
        latest=db.execute('SELECT MAX(rowid) FROM borme_recovery_scope').fetchone()[0] if 'borme_recovery_scope' in tables else None
        if latest is None or str(latest)!=meta.get('registry_extinction_recovery_scope'): raise ValueError('Registry recovery scope is stale')
    sanction=meta.get('sanction_overlap_revision','') if meta.get('sanction_overlap_status')=='evaluated' and meta.get('sanction_overlap_generation')==meta.get('detector_generation') else ''
    if sanction != meta.get('case_sanction_overlap_revision',''):
        raise ValueError('Sanction cases are stale')
    if sanction: require_tables({'sanction_overlap','official_sanction','official_attempt','official_snapshot'},'Sanction')
    marker=db.execute("SELECT COALESCE(MAX(id),0) FROM official_attempt WHERE kind='sanctions' AND status='ok'").fetchone()[0] if 'official_attempt' in tables else 0
    if 'sanction_overlap_revision' in meta and str(marker)!=meta.get('sanction_overlap_source_marker'):
        raise ValueError('Sanction capture has changed')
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
    source_files = dict(db.execute('SELECT archivo,sha256 FROM fuente_observacion')) if 'fuente_observacion' in tables else {}
    zip_coverage=[dict(zip(('fuente','anio','entradas','guardados','bytes'),row)) for row in db.execute('SELECT fuente,anio,entradas,guardados,bytes FROM placsp_zip ORDER BY fuente,anio')] if 'placsp_zip' in tables else []
    receipts=[dict(zip(('attempt_id','scope_url','requested_asof','attempted_at','snapshot_sha256'),row)) for row in db.execute('''WITH ranked AS (SELECT *,ROW_NUMBER() OVER (PARTITION BY request_url,request_body,requested_asof ORDER BY id DESC) n FROM official_attempt WHERE kind='sanctions' AND status='ok') SELECT a.id,a.request_url,a.requested_asof,a.attempted_at,s.sha256 FROM ranked a JOIN official_snapshot s ON s.id=a.snapshot_id WHERE a.n=1 ORDER BY a.id''')] if {'official_attempt','official_snapshot'}.issubset(tables) else []
    registry_scope=[dict(zip(('cve','beneficiary_id','registry','outcome','sha256'),row)) for row in db.execute('SELECT cve,beneficiario_id,registro_key,outcome,sha256 FROM borme_recovery_scope_doc WHERE scope_id=? ORDER BY cve,beneficiario_id',(int(meta['registry_extinction_recovery_scope']),))] if meta.get('registry_extinction_recovery_scope') and 'borme_recovery_scope_doc' in tables else []
    info = {'sampler_version': 'sha256-stratified-v1', 'seed': seed, 'per_stratum': per_stratum, 'source': meta, 'placsp_source':placsp,'placsp_archives':zip_coverage,'sanction_receipts':receipts,'registry_scope':registry_scope,'source_files_sha256': source_files,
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
