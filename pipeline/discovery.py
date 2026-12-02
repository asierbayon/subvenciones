#!/usr/bin/env python3
"""Build an editorial discovery index from attributable, current case evidence."""
from __future__ import annotations
import argparse
from collections import defaultdict
from datetime import date, datetime, timezone
import hashlib
import json
from pathlib import Path
import re
import sqlite3

VERSION='discovery-v1'
GENERIC={'servicio','servicios','compra','compras','suministro','suministros','material','materiales','trabajos','contrato','contratos','municipal','municipales','factura','facturas','facturacion','mensual','cuota','pago','pagos','importe','concepto','comida','copias','empresa','energia','electrica','energia','mantenimiento','varios','otros','correspondiente','prestacion','general','fija','fijo','mes','ano','sociedad','limitada','anonima'}


def informative_title(value: str, beneficiary: str) -> bool:
    text=(value or '').casefold()
    if re.search(r'\b[a-z]\d{7}[0-9a-z]\b',text) or re.search(r'\b(?:s\.?l\.?u?|s\.?a\.?)\b',text): return False
    words=re.findall(r'[a-záéíóúñ]{4,}',text)
    if any(word in {'aquaservice','facturacion','facturación','consumo','cuota','peaje','factura','recibo'} for word in words): return False
    if ('mensual' in words and any(w.startswith(('factur','cuota')) for w in words)): return False
    meaningful={w for w in words if w not in GENERIC}
    if len(meaningful)<2: return False
    bwords=set(re.findall(r'[a-záéíóúñ]{4,}',(beneficiary or '').casefold()))-GENERIC
    return not (bwords and meaningful.issubset(bwords))


def key(*parts: object) -> str:
    return hashlib.sha256(json.dumps(parts,ensure_ascii=False,separators=(',',':')).encode()).hexdigest()


def materialize(db: sqlite3.Connection) -> int:
    db.execute('SAVEPOINT discovery_snapshot')
    try:
        result=_materialize(db)
        db.execute('RELEASE discovery_snapshot')
        return result
    except Exception:
        db.execute('ROLLBACK TO discovery_snapshot');db.execute('RELEASE discovery_snapshot');raise


def _materialize(db: sqlite3.Connection) -> int:
    meta=dict(db.execute('SELECT key,value FROM meta'))
    placsp=dict(db.execute('SELECT key,value FROM placsp_meta'))
    borme=dict(db.execute('SELECT clave,valor FROM borme_meta'))
    if meta.get('source_record_policy')!='distinct_id_v1' or meta.get('detectors_stale')!='0' or not meta.get('detector_generation') or meta.get('case_detector_generation')!=meta.get('detector_generation') or meta.get('case_projection_version')!='authority-year-case-v3' or not meta.get('case_projection_at'):
        raise ValueError('Current case projection required')
    if not meta.get('programme_share_revision') or meta.get('programme_share_generation')!=meta.get('detector_generation') or meta.get('case_programme_share_revision')!=meta.get('programme_share_revision'):
        raise ValueError('Current programme projection required')
    if not borme.get('generado_en') or not placsp.get('generado') or not placsp.get('procurement_legacy_lead_revision') or meta.get('case_procurement_lead_revision')!=placsp.get('procurement_legacy_lead_revision') or placsp.get('procurement_legacy_lead_version')!='title-dir3-90d-v2' or placsp.get('generado')!=placsp.get('procurement_legacy_lead_source_generation'):
        raise ValueError('Current procurement projection required')
    db.execute('SAVEPOINT discovery')
    try:
        db.execute('DROP TABLE IF EXISTS temp.discovery_case_grant')
        db.execute('CREATE TEMP TABLE discovery_case_grant AS SELECT concesion_id,case_key FROM case_grant')
        db.execute('CREATE INDEX temp.discovery_case_grant_id ON discovery_case_grant(concesion_id)')
        leads=[]
        # Keep the best qualifying real 90-day window, not the longer union episode.
        windows=db.execute('''SELECT m.case_key,l.key,l.nif,l.dir3,w.window_key,w.desde,w.hasta,w.n,c.nombre,c.organismo,
            COUNT(DISTINCT i.fecha),MIN(i.titulo),SUM(CASE WHEN i.url LIKE 'https://%' THEN 1 ELSE 0 END),
            SUM(CASE WHEN i.fecha_tipo='adjudicacion' THEN 1 ELSE 0 END),SUM(CASE WHEN i.fecha_tipo='publicacion' THEN 1 ELSE 0 END)
          FROM case_procurement_lead m JOIN procurement_legacy_lead l ON l.key=m.lead_key
          JOIN case_record c ON c.key=m.case_key JOIN procurement_legacy_lead_window w ON w.lead_key=l.key
          JOIN procurement_legacy_lead_window_item wi ON wi.window_key=w.window_key
          JOIN procurement_legacy_lead_item i ON i.lead_key=l.key AND i.entrada_id=wi.entrada_id
          GROUP BY m.case_key,l.key,w.window_key HAVING COUNT(DISTINCT i.fecha)>=2 AND SUM(CASE WHEN i.url LIKE 'https://%' THEN 1 ELSE 0 END)>0''')
        best={}
        for case,source,nif,dir3,wid,start,end,n,name,authority,days,title,urls,award_dates,publication_dates in windows:
            if not informative_title(title,name): continue
            value=(int(award_dates==n),int(award_dates>0),n,days,end,wid)
            if source not in best or value>best[source][0]: best[source]=(value,(case,source,nif,dir3,wid,start,end,n,name,authority,days,title,urls,award_dates,publication_dates))
        for _,row in best.values():
            case,source,nif,dir3,wid,start,end,n,name,authority,days,title,urls,award_dates,publication_dates=row
            info={'window_key':wid,'source_key':source,'window_start':start,'window_end':end,'distinct_folders':n,'distinct_dates':days,'source_links':urls,'award_dates':award_dates,'publication_dates':publication_dates,'other_dates':n-award_dates-publication_dates,'object':title,'amount_basis':'unknown','next_check':'Comprobar los expedientes y si describen el mismo objeto.'}
            leads.append({'key':key('procurement',source),'case':case,'other':'','kind':'procurement','nif':nif,'authority':authority,'name':name,'start':start,'end':end,'evidence':n,'impact':min(n,20),'info':info})
        for source,call,nif,beneficiary,y1,y2,a1,a2,t1,t2,s1,s2 in db.execute('SELECT key,call_id,nif,beneficiario_id,anio_anterior,anio_actual,importe_anterior,importe_actual,total_anterior,total_actual,cuota_anterior,cuota_actual FROM programme_share'):
            if a2<=a1 or t2<0.5*t1: continue
            counts={year:(count,recipients) for year,count,recipients in db.execute('''SELECT c.anio,COUNT(*),COUNT(DISTINCT NULLIF(p.nif,'')) FROM concesion c INDEXED BY idx_con_conv
              JOIN lut_instrumento i ON i.id=c.instrumento_id AND i.slug='subvencion'
              LEFT JOIN beneficiario b ON b.id=c.beneficiario_id LEFT JOIN lut_persona p ON p.id=b.persona_id
              WHERE c.id_convocatoria=? AND c.anio IN (?,?) AND c.importe>=0 GROUP BY c.anio''',(call,y1,y2))}
            if any(year not in counts or min(counts[year])<3 for year in (y1,y2)): continue
            links={}
            for year,case in db.execute('''SELECT DISTINCT c.anio,g.case_key FROM programme_share_item i JOIN concesion c ON c.id=i.grant_id
              JOIN discovery_case_grant g ON g.concesion_id=c.id WHERE i.pattern_key=? AND c.anio IN (?,?)''',(source,y1,y2)):
                links.setdefault(year,set()).add(case)
            if any(len(links.get(year,set()))!=1 for year in (y1,y2)): continue
            current=next(iter(links[y2])); previous=next(iter(links[y1]))
            row=db.execute('SELECT nombre,organismo FROM case_record WHERE key=?',(current,)).fetchone()
            if not row: continue
            info={'source_key':source,'call_id':call,'years':[y1,y2],'recipient_amounts':[a1,a2],'pool_amounts':[t1,t2],'shares':[s1,s2],'grants':[counts[y1][0],counts[y2][0]],'recipients':[counts[y1][1],counts[y2][1]],'amount_basis':'cash_grants_awarded','next_check':'Revisar la convocatoria y las concesiones de ambos años.'}
            leads.append({'key':key('programme',source),'case':current,'other':previous,'kind':'programme','nif':nif,'authority':row[1],'name':row[0],'start':f'{y1}-01-01','end':f'{y2}-12-31','evidence':sum(v[0] for v in counts.values()),'impact':round((s2-s1)*1000),'info':info})
        # Candidate identity is a unique name match, not a verified corporate NIF link.
        young=db.execute('''SELECT c.case_key,r.nif,r.nombre,r.organismo,g.id,g.fecha,g.importe,e.fecha_constitucion,e.fuente_const,
          e.fecha_disolucion,e.fuente_dis,COALESCE(cv.titulo,''),g.id_convocatoria,COALESCE(cv.codigo_bdns,''),e.registro_key,COALESCE(e.cierre,''),
          ROW_NUMBER() OVER(PARTITION BY c.case_key ORDER BY CASE WHEN e.fecha_disolucion>=g.fecha AND e.fecha_disolucion<=date(g.fecha,'+3 years') AND e.fuente_dis LIKE 'BORME-%' AND COALESCE(e.cierre,'') NOT IN ('fusion','escision') THEN 0 ELSE 1 END,g.fecha,g.id) AS ranking
          FROM case_grant c JOIN case_record r ON r.key=c.case_key CROSS JOIN concesion g ON g.id=c.concesion_id
          CROSS JOIN lut_instrumento i ON i.id=g.instrumento_id AND i.slug='subvencion'
          CROSS JOIN borme_empresa e ON e.beneficiario_id=g.beneficiario_id AND e.nif=r.nif
          LEFT JOIN convocatoria cv ON cv.id=g.id_convocatoria
          WHERE e.confianza='alta' AND e.n_candidatas=1 AND e.registro_key IS NOT NULL AND e.fecha_constitucion IS NOT NULL
            AND e.fuente_const LIKE 'BORME-%' AND g.importe>0 AND g.fecha>=e.fecha_constitucion
            AND g.fecha<=date(e.fecha_constitucion,'+365 days')''')
        for case,nif,name,authority,gid,day,amount,formed,cve,closed,close_cve,grant_title,call_id,call_code,registry,closure_cause,ranking in young:
            if ranking!=1: continue
            try:
                if date.fromisoformat(day).isoformat()!=day or date.fromisoformat(formed).isoformat()!=formed: continue
            except (ValueError,TypeError): continue
            try:
                closes = bool(closure_cause not in ('fusion','escision') and close_cve and close_cve.startswith('BORME-') and date.fromisoformat(closed).isoformat()==closed and date.fromisoformat(day)<=date.fromisoformat(closed) and (date.fromisoformat(closed)-date.fromisoformat(day)).days<=1096)
            except (ValueError,TypeError): closes=False
            if not closes and (date.fromisoformat(day)-date.fromisoformat(formed)).days>90: continue
            expected=bool(re.search(r'neotec|start[ -]?up|emprend|autoempleo|creaci[oó]n de empresas|nuevas empresas',grant_title or '',re.IGNORECASE))
            info={'grant_id':gid,'grant_date':day,'grant_amount':amount,'grant_title':grant_title,'call_id':call_id,'call_code':call_code,'registry_sheet':registry,'registry_date':formed,'registry_cve':cve,'dissolution_date':closed if closes else '', 'dissolution_cve':close_cve if closes else '', 'dissolution_cause_in_aggregate':closure_cause if closes else '', 'registry_date_precision':'extractor_date_may_be_publication','dissolution_date_precision':'extractor_date_may_be_publication','expected_scheme_terms':expected, 'identity':'name_match_unverified','amount_basis':'cash_grant_awarded','next_check':'Comparar los anuncios registrales con la identidad, las fechas y las bases de la convocatoria.'}
            leads.append({'key':key('young',case,gid),'case':case,'other':'','kind':'young','nif':nif,'authority':authority,'name':name,'start':formed,'end':day,'evidence':2 if closes else 1,'impact':2 if closes else 1,'discount':int(expected),'info':info})
        # Interleave repeated entities rather than silently dropping any lead.
        by_nif=defaultdict(list)
        kind_order={'programme':0,'procurement':1,'young':2}
        for lead in leads: by_nif[lead['nif']].append(lead)
        for entries in by_nif.values():
            entries.sort(key=lambda x:(kind_order[x['kind']],-x['impact'],x['key']))
            for order,lead in enumerate(entries): lead['diversity']=order
        families=defaultdict(list)
        for lead in leads: families[lead['kind']].append(lead)
        for items in families.values():
            items.sort(key=lambda x:(x['diversity'],-x['impact'],x.get('discount',0),-min(x['evidence'],20),x['key']))
            for position,lead in enumerate(items): lead['family_position']=position
        leads.sort(key=lambda x:(x['family_position'],kind_order[x['kind']]))
        for lead in leads:
            lead['info']['editorial_ranking']={'basis':{'programme':'Incremento de cuota y de importe propio con cohortes comparables.','procurement':'Expedientes distintos en una misma ventana; el recuento se limita para el orden.','young':'Proximidad entre fecha registral y concesión; se prioriza una segunda fecha registral.'}[lead['kind']], 'family_interleaving':True,'entity_repeat_position':lead['diversity'],'support_cap':20 if lead['kind']=='procurement' else None,'expected_scheme_discount':bool(lead.get('discount',0)),'not_confidence_or_irregularity':True}
        db.execute('DROP TABLE IF EXISTS discovery_lead_next')
        db.execute('''CREATE TABLE discovery_lead_next (key TEXT PRIMARY KEY,case_key TEXT NOT NULL,other_case_key TEXT NOT NULL,kind TEXT NOT NULL,
          nif TEXT NOT NULL,nombre TEXT NOT NULL,organismo TEXT NOT NULL,desde TEXT NOT NULL,hasta TEXT NOT NULL,evidence_count INTEGER NOT NULL,
          rank INTEGER NOT NULL,info_json TEXT NOT NULL)''')
        db.executemany('INSERT INTO discovery_lead_next VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',[(l['key'],l['case'],l['other'],l['kind'],l['nif'],l['name'],l['authority'],l['start'],l['end'],l['evidence'],rank,json.dumps(l['info'],ensure_ascii=False,separators=(',',':'))) for rank,l in enumerate(leads)])
        db.execute('DROP TABLE IF EXISTS discovery_lead')
        db.execute('ALTER TABLE discovery_lead_next RENAME TO discovery_lead')
        db.execute('CREATE INDEX discovery_lead_rank ON discovery_lead(rank)')
        values={'discovery_version':VERSION,'discovery_at':datetime.now(timezone.utc).isoformat(),'discovery_case_at':meta.get('case_projection_at',''),'discovery_generation':meta['detector_generation'],'discovery_programme_revision':meta['programme_share_revision'],'discovery_procurement_revision':placsp['procurement_legacy_lead_revision'],'discovery_borme_generation':borme.get('generado_en','')}
        db.executemany('INSERT OR REPLACE INTO meta(key,value) VALUES (?,?)',values.items())
        db.execute('RELEASE discovery')
        return len(leads)
    except Exception:
        db.execute('ROLLBACK TO discovery'); db.execute('RELEASE discovery'); raise


def main() -> None:
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--db',type=Path,required=True);args=parser.parse_args()
    if not args.db.is_file(): parser.error('Database file does not exist')
    with sqlite3.connect(args.db) as db: print(f'{materialize(db)} pistas de descubrimiento')


if __name__=='__main__': main()
