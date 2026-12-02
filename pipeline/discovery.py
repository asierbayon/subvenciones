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
import unicodedata

VERSION='discovery-v2'
GENERIC={'servicio','servicios','compra','compras','suministro','suministros','material','materiales','trabajos','contrato','contratos','municipal','municipales','factura','facturas','facturacion','mensual','cuota','pago','pagos','importe','concepto','comida','copias','empresa','energia','electrica','energia','mantenimiento','varios','otros','correspondiente','prestacion','general','fija','fijo','mes','ano','sociedad','limitada','anonima'}


def informative_title(value: str, beneficiary: str) -> bool:
    text=(value or '').casefold()
    if re.search(r'\b[a-z]\d{7}[0-9a-z]\b',text) or re.search(r'\b(?:s\.?l\.?u?|s\.?a\.?)\b',text): return False
    words=re.findall(r'[a-záéíóúñ]{4,}',text)
    if ('mensual' in words and any(w.startswith(('factur','cuota')) for w in words)): return False
    meaningful={w for w in words if w not in GENERIC}
    if len(meaningful)<2: return False
    bwords=set(re.findall(r'[a-záéíóúñ]{4,}',(beneficiary or '').casefold()))-GENERIC
    return not (bwords and meaningful.issubset(bwords))


def folded(value: str) -> str:
    return ''.join(c for c in unicodedata.normalize('NFKD',(value or '').casefold()) if not unicodedata.combining(c))


def specific_object(value: str) -> bool:
    text=re.split(r'esta administracion no dispone|para el normal funcionamiento|para cubrir el objeto del contrato|no puede ser ejecutado por el personal',folded(value),maxsplit=1)[0]
    action=r'rehabilit|reparac|adaptacion|conserjer|climatiz|instalacion de\b|mantenimiento|organiza|construcc|renovac|actuacion|trabajos|profesional|servicio|asistencia tecnica|soporte tecnico|obras?\b'
    if not re.search(action,text): return False
    if re.search(r'\b[a-z]{1,3}\d{3,}[a-z0-9]{2,}\b',text): return True
    site=r'maquina|edificio|centro|hospital|colegio|escuela|parque|infraestructura|instalacion|museo|auditorio|teatro|vehiculo|calle|plaza|finca|tuberia|conduccion|puente|informatica|software|aplicacion|festival|congreso|feria|evento|proyecto'
    if not re.search(site,text): return False
    generic=GENERIC | {'realizacion','necesidad','administracion','suficientes','contratacion','municipal','municipales','deportivo','deportivos','deportivas','publica','publicas','publicos','dependencias','diferentes','diversos','trabajo','trabajos','general','especifico','catering','evento','servicio','proyecto','edificio','centro','hospital','colegio','escuela','parque','finca','instalacion','maquina','vehiculo','mantenimiento','asistencia','tecnica','obras','obra'}
    return any(word not in generic and not re.search(action,word) for word in re.findall(r'[a-z]{4,}',text))


def routine_title(value: str) -> bool:
    text=folded(value)
    if re.search(r'aquaservice|factur|\bcuota\b|\bconsumo\b|\bpeaje\b|\brecibo\b|fotocopi|copiadora|impresora|gasolina|gasoleo|combustible|gas natural|electricidad|suministro electrico|energia electrica|suministro de agua|material sanitario|mat[. ]*quir[. ]*asist[. ]*curas',text): return True
    if not specific_object(value) and re.search(r'reprograf|pintura|drogueria|catering|\blibros\b|\bpienso\b|alimentacion',text): return True
    return bool(re.search(r'transporte',text) and re.search(r'deport|futbol|equipo',text))


def expected_scheme(value: str) -> bool:
    text=folded(value)
    return bool(re.search(r'neotec|start[ -]?up|emprend|autoempleo|creacion de empresas|nuevas empresas|covid|pandemia|contratacion indefinida|fomento de (?:la )?contratacion|(?:fomento|incentiv|creacion|apoyo).{0,30}empleo',text))


def key(*parts: object) -> str:
    return hashlib.sha256(json.dumps(parts,ensure_ascii=False,separators=(',',':')).encode()).hexdigest()


def materialize(db: sqlite3.Connection, revision: str = '') -> int:
    db.execute('SAVEPOINT discovery_snapshot')
    try:
        result=_materialize(db,revision)
        db.execute('RELEASE discovery_snapshot')
        return result
    except Exception:
        db.execute('ROLLBACK TO discovery_snapshot');db.execute('RELEASE discovery_snapshot');raise


def _materialize(db: sqlite3.Connection, revision: str) -> int:
    meta=dict(db.execute('SELECT key,value FROM meta'))
    placsp=dict(db.execute('SELECT key,value FROM placsp_meta'))
    borme=dict(db.execute('SELECT clave,valor FROM borme_meta'))
    if meta.get('source_record_policy')!='distinct_id_v1' or meta.get('detectors_stale')!='0' or not meta.get('detector_generation') or meta.get('case_detector_generation')!=meta.get('detector_generation') or meta.get('case_projection_version')!='authority-year-case-v3' or not meta.get('case_projection_at'):
        raise ValueError('Current case projection required')
    if not meta.get('programme_share_revision') or meta.get('programme_share_generation')!=meta.get('detector_generation') or meta.get('case_programme_share_revision')!=meta.get('programme_share_revision'):
        raise ValueError('Current programme projection required')
    if not borme.get('generado_en') or not placsp.get('generado') or not placsp.get('procurement_legacy_lead_revision') or meta.get('case_procurement_lead_revision')!=placsp.get('procurement_legacy_lead_revision') or placsp.get('procurement_legacy_lead_version')!='title-dir3-90d-v2' or placsp.get('generado')!=placsp.get('procurement_legacy_lead_source_generation'):
        raise ValueError('Current procurement projection required')
    source_tables={row[0] for row in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
    capture_tables={'discovery_registry_scope','discovery_registry_scope_doc','discovery_registry_match','discovery_registry_snapshot','discovery_registry_attempt'}
    if source_tables & capture_tables and not capture_tables.issubset(source_tables): raise ValueError('Registry capture is incomplete')
    scope=0
    if capture_tables.issubset(source_tables):
        latest=db.execute('SELECT rowid,case_at FROM discovery_registry_scope ORDER BY rowid DESC LIMIT 1').fetchone()
        if latest:
            if latest[1]!=meta['case_projection_at']: raise ValueError('Registry capture belongs to an older case projection')
            scope=latest[0]
            if db.execute("SELECT 1 FROM discovery_registry_scope_doc WHERE scope_id=? AND outcome='pending' LIMIT 1",(scope,)).fetchone():
                raise ValueError('Registry capture is still pending; finish or retry before publishing discovery')
    db.execute('SAVEPOINT discovery')
    try:
        db.execute('DROP TABLE IF EXISTS temp.discovery_case_grant')
        db.execute('CREATE TEMP TABLE discovery_case_grant AS SELECT concesion_id,case_key FROM case_grant')
        db.execute('CREATE INDEX temp.discovery_case_grant_id ON discovery_case_grant(concesion_id)')
        leads=[]
        authority_names={}
        if db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='placsp_dir3'").fetchone():
            for code,name,_ in db.execute("SELECT dir3,nombre,n FROM placsp_dir3 ORDER BY dir3,n DESC,nombre"):
                if name and code not in authority_names: authority_names[code]=name
        shared_titles={(dir3,title):count for dir3,title,count in db.execute('SELECT dir3,titulo_norm,COUNT(DISTINCT nif) FROM procurement_legacy_lead GROUP BY dir3,titulo_norm')}
        # Keep the best qualifying real 90-day window, not the longer union episode.
        windows=db.execute('''SELECT m.case_key,l.key,l.nif,l.dir3,w.window_key,w.desde,w.hasta,w.n,c.nombre,c.organismo,
            COUNT(DISTINCT i.fecha),MIN(i.titulo),SUM(CASE WHEN i.url LIKE 'https://%' THEN 1 ELSE 0 END),
            SUM(CASE WHEN i.fecha_tipo='adjudicacion' THEN 1 ELSE 0 END),SUM(CASE WHEN i.fecha_tipo='publicacion' THEN 1 ELSE 0 END),l.titulo_norm
          FROM case_procurement_lead m JOIN procurement_legacy_lead l ON l.key=m.lead_key
          JOIN case_record c ON c.key=m.case_key JOIN procurement_legacy_lead_window w ON w.lead_key=l.key
          JOIN procurement_legacy_lead_window_item wi ON wi.window_key=w.window_key
          JOIN procurement_legacy_lead_item i ON i.lead_key=l.key AND i.entrada_id=wi.entrada_id
          GROUP BY m.case_key,l.key,w.window_key HAVING COUNT(DISTINCT i.fecha)>=2 AND SUM(CASE WHEN i.url LIKE 'https://%' THEN 1 ELSE 0 END)>0''')
        best={}
        for case,source,nif,dir3,wid,start,end,n,name,authority,days,title,urls,award_dates,publication_dates,normalized_title in windows:
            if not informative_title(title,name): continue
            value=(int(award_dates==n),int(award_dates>0),n,days,end,wid)
            if source not in best or value>best[source][0]: best[source]=(value,(case,source,nif,dir3,wid,start,end,n,name,authority,days,title,urls,award_dates,publication_dates,normalized_title))
        for _,row in best.values():
            case,source,nif,dir3,wid,start,end,n,name,authority,days,title,urls,award_dates,publication_dates,normalized_title=row
            routine=routine_title(title)
            shared=shared_titles.get((dir3,normalized_title),0)
            buyer_name=authority_names.get(dir3,authority)
            specific=specific_object(title)
            band=0 if n>=5 and award_dates==n and specific and not routine and shared<3 else 1
            info={'window_key':wid,'source_key':source,'window_start':start,'window_end':end,'distinct_folders':n,'distinct_dates':days,'source_links':urls,'award_dates':award_dates,'publication_dates':publication_dates,'other_dates':n-award_dates-publication_dates,'object':title,'specific_object_terms':specific,'routine_context':routine,'retained_counterparties_same_title':shared,'dir3':dir3,'authority_label_source':'placsp_dir3' if dir3 in authority_names else 'dir3_only','amount_basis':'unknown','next_check':'Comprobar los expedientes y si describen el mismo objeto.'}
            leads.append({'key':key('procurement',source),'case':case,'other':'','kind':'procurement','nif':nif,'authority':buyer_name,'buyer':'placsp:'+dir3,'object_cluster':'placsp:'+dir3+':'+normalized_title,'name':name,'start':start,'end':end,'evidence':n,'impact':min(n,20),'discount':int(routine or shared>=3),'band':band,'info':info})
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
            row=db.execute('SELECT nombre,organismo,organismo_id FROM case_record WHERE key=?',(current,)).fetchone()
            if not row: continue
            call_row=db.execute("SELECT COALESCE(titulo,''),COALESCE(codigo_bdns,'') FROM convocatoria WHERE id=?",(call,)).fetchone() or ('','')
            fiscal_public=bool(nif and nif[0] in 'PQS')
            info={'source_key':source,'call_id':call,'call_title':call_row[0],'call_code':call_row[1],'years':[y1,y2],'recipient_amounts':[a1,a2],'pool_amounts':[t1,t2],'shares':[s1,s2],'grants':[counts[y1][0],counts[y2][0]],'recipients':[counts[y1][1],counts[y2][1]],'fiscal_public_prefix':fiscal_public,'amount_basis':'cash_grants_awarded','next_check':'Revisar la convocatoria y las concesiones de ambos años.'}
            band=0 if min(counts[y1][1],counts[y2][1])>=5 and t2>=0.7*t1 and not fiscal_public else 1
            leads.append({'key':key('programme',source),'case':current,'other':previous,'kind':'programme','nif':nif,'authority':row[1],'buyer':'bdns:'+str(row[2]),'name':row[0],'start':f'{y1}-01-01','end':f'{y2}-12-31','evidence':sum(v[0] for v in counts.values()),'impact':round((s2-s1)*1000),'discount':int(fiscal_public),'band':band,'info':info})
        # Candidate identity is a unique name match, not a verified corporate NIF link.
        young=db.execute('''SELECT c.case_key,r.nif,r.nombre,r.organismo,r.organismo_id,g.id,g.fecha,g.importe,e.fecha_constitucion,e.fuente_const,
          e.fecha_disolucion,e.fuente_dis,COALESCE(cv.titulo,''),g.id_convocatoria,COALESCE(cv.codigo_bdns,''),e.registro_key,COALESCE(e.cierre,''),
          ROW_NUMBER() OVER(PARTITION BY c.case_key ORDER BY CASE WHEN e.fecha_disolucion>=g.fecha AND e.fecha_disolucion<=date(g.fecha,'+3 years') AND e.fuente_dis LIKE 'BORME-%' AND COALESCE(e.cierre,'') NOT IN ('fusion','escision') THEN 0 ELSE 1 END,g.fecha,g.id) AS ranking
          FROM case_grant c JOIN case_record r ON r.key=c.case_key CROSS JOIN concesion g ON g.id=c.concesion_id
          CROSS JOIN lut_instrumento i ON i.id=g.instrumento_id AND i.slug='subvencion'
          CROSS JOIN borme_empresa e ON e.beneficiario_id=g.beneficiario_id AND e.nif=r.nif
          LEFT JOIN convocatoria cv ON cv.id=g.id_convocatoria
          WHERE e.confianza='alta' AND e.n_candidatas=1 AND e.registro_key IS NOT NULL AND e.fecha_constitucion IS NOT NULL
            AND e.fuente_const LIKE 'BORME-%' AND g.importe>0 AND g.fecha>=e.fecha_constitucion
            AND g.fecha<=date(e.fecha_constitucion,'+365 days')''')
        for case,nif,name,authority,authority_id,gid,day,amount,formed,cve,closed,close_cve,grant_title,call_id,call_code,registry,closure_cause,ranking in young:
            if ranking!=1: continue
            try:
                if date.fromisoformat(day).isoformat()!=day or date.fromisoformat(formed).isoformat()!=formed: continue
            except (ValueError,TypeError): continue
            try:
                closes = bool(closure_cause not in ('fusion','escision') and close_cve and close_cve.startswith('BORME-') and date.fromisoformat(closed).isoformat()==closed and date.fromisoformat(day)<=date.fromisoformat(closed) and (date.fromisoformat(closed)-date.fromisoformat(day)).days<=1096)
            except (ValueError,TypeError): closes=False
            if not closes and (date.fromisoformat(day)-date.fromisoformat(formed)).days>90: continue
            expected=expected_scheme(grant_title)
            info={'grant_id':gid,'grant_date':day,'grant_amount':amount,'grant_title':grant_title,'call_id':call_id,'call_code':call_code,'registry_sheet':registry,'registry_date':formed,'registry_cve':cve,'dissolution_date':closed if closes else '', 'dissolution_cve':close_cve if closes else '', 'dissolution_cause_in_aggregate':closure_cause if closes else '', 'registry_date_precision':'extractor_date_may_be_publication','dissolution_date_precision':'extractor_date_may_be_publication','expected_scheme_terms':expected, 'identity':'name_match_unverified','amount_basis':'cash_grant_awarded','next_check':'Comparar los anuncios registrales con la identidad, las fechas y las bases de la convocatoria.'}
            gap=(date.fromisoformat(closed)-date.fromisoformat(day)).days if closes else 99999
            temporal=3 if gap<=90 else 2 if gap<=365 else 1 if gap<=730 else 0
            materiality=2 if amount>=50000 else 1 if amount>=5000 else 0
            band=0 if closes and gap<=365 and amount>=5000 and not expected else 1
            leads.append({'key':key('young',case,gid),'case':case,'other':'','kind':'young','nif':nif,'authority':authority,'buyer':'bdns:'+str(authority_id),'name':name,'start':formed,'end':day,'evidence':2 if closes else 1,'impact':2 if closes else 1,'discount':int(expected),'temporal':temporal,'materiality':materiality,'band':band,'info':info})
        registry_rows=db.execute('''SELECT cg.case_key,r.nif,r.nombre,r.organismo,r.organismo_id,g.id,g.fecha,g.importe,e.fecha_constitucion,e.fuente_const,
          e.fecha_disolucion,e.fuente_dis,COALESCE(cv.titulo,''),g.id_convocatoria,COALESCE(cv.codigo_bdns,''),e.registro_key,COALESCE(e.cierre,'')
          FROM alert_borme_sociedad_item ai CROSS JOIN alert_borme_sociedad a ON a.id=ai.alert_id AND a.regla='disuelta_pronto'
          CROSS JOIN concesion g ON g.id=ai.concesion_id CROSS JOIN discovery_case_grant cg ON cg.concesion_id=g.id
          CROSS JOIN case_record r ON r.key=cg.case_key AND r.nif=a.nif
          CROSS JOIN lut_instrumento inst ON inst.id=g.instrumento_id AND inst.slug='subvencion'
          CROSS JOIN borme_empresa e ON e.beneficiario_id=g.beneficiario_id AND e.nif=r.nif
          LEFT JOIN convocatoria cv ON cv.id=g.id_convocatoria
          WHERE e.confianza='alta' AND e.n_candidatas=1 AND e.registro_key IS NOT NULL
          AND e.fecha_disolucion>=g.fecha AND e.fecha_disolucion<=date(g.fecha,'+540 days')
          AND e.fuente_dis LIKE 'BORME-%' AND COALESCE(e.cierre,'') NOT IN ('fusion','escision') AND g.importe>0''')
        existing={lead['case']:lead for lead in leads if lead['kind']=='young'}
        for case,nif,name,authority,authority_id,gid,day,amount,formed,cve,closed,close_cve,grant_title,call_id,call_code,registry,closure_cause in registry_rows:
            try:
                if date.fromisoformat(day).isoformat()!=day or date.fromisoformat(closed).isoformat()!=closed: continue
                gap=(date.fromisoformat(closed)-date.fromisoformat(day)).days
                if gap<0 or gap>540: continue
                if formed and date.fromisoformat(formed).isoformat()!=formed: formed=''
            except (ValueError,TypeError): continue
            previous=existing.get(case)
            if previous and previous['info'].get('dissolution_date'):
                try: previous_gap=(date.fromisoformat(previous['info']['dissolution_date'])-date.fromisoformat(previous['info']['grant_date'])).days
                except (ValueError,TypeError): previous_gap=99999
                if previous_gap<=gap: continue
            expected=expected_scheme(grant_title)
            info={'grant_id':gid,'grant_date':day,'grant_amount':amount,'grant_title':grant_title,'call_id':call_id,'call_code':call_code,'registry_sheet':registry,'registry_date':formed or '', 'registry_cve':cve or '', 'dissolution_date':closed,'dissolution_cve':close_cve,'dissolution_cause_in_aggregate':closure_cause,'registry_date_precision':'extractor_date_may_be_publication','dissolution_date_precision':'extractor_date_may_be_publication','expected_scheme_terms':expected,'identity':'name_match_unverified','amount_basis':'cash_grant_awarded','next_check':'Comparar el anuncio registral con la identidad, la fecha del acto y las bases de la convocatoria.'}
            temporal=3 if gap<=90 else 2 if gap<=365 else 1
            materiality=2 if amount>=50000 else 1 if amount>=5000 else 0
            lead={'key':key('young',case,gid),'case':case,'other':'','kind':'young','nif':nif,'authority':authority,'buyer':'bdns:'+str(authority_id),'name':name,'start':formed or day,'end':closed,'evidence':2 if cve else 1,'impact':2,'discount':int(expected),'temporal':temporal,'materiality':materiality,'band':0 if gap<=365 and amount>=5000 and not expected else 1,'info':info}
            if previous: leads.remove(previous)
            leads.append(lead);existing[case]=lead
        # A featured interval needs an exact source act, sheet, CVE and date
        # role from the latest bounded capture. Name identity remains unverified.
        for lead in leads:
            if lead['kind']!='young': continue
            info=lead['info'];info['same_act_supported']=False
            info['aggregate_event_date']=info.get('dissolution_date','')
            matches=[]
            if scope and info.get('dissolution_cve') and info.get('registry_sheet'):
                matches=db.execute('''SELECT m.event_date,m.date_role,m.publication,m.event_type,m.source_url,m.sha256,m.retrieved_at,m.anuncio
                  FROM discovery_registry_scope_doc d JOIN discovery_registry_match m ON m.scope_id=d.scope_id AND m.cve=d.cve AND m.registry_sheet=d.registry_sheet AND m.sha256=d.sha256
                  WHERE d.scope_id=? AND d.cve=? AND d.registry_sheet=? AND d.outcome='matched' ''',(scope,info['dissolution_cve'],info['registry_sheet'])).fetchall()
            if len(matches)==1:
                event_day,role,publication,event_type,url,sha,retrieved,announcement=matches[0]
                try: gap=(date.fromisoformat(event_day)-date.fromisoformat(info['grant_date'])).days
                except (ValueError,TypeError): gap=-1
                if gap>=0 and role in ('inscription','publication'):
                    info.update({'same_act_supported':True,'source_event_date':event_day,'source_date_role':role,'source_publication_date':publication,'source_event_type':event_type,'source_url':url,'source_sha256':sha,'source_retrieved_at':retrieved,'source_announcement':announcement})
                    lead['end']=event_day
                    lead['temporal']=3 if gap<=90 else 2 if gap<=365 else 1 if gap<=730 else 0
                    lead['band']=0 if gap<=365 and info['grant_amount']>=5000 and not lead['discount'] else 1
                    continue
            lead['band']=1
        # Interleave repeated entities rather than silently dropping any lead.
        by_nif=defaultdict(list)
        kind_order={'programme':0,'procurement':1,'young':2}
        for lead in leads: by_nif[lead['nif']].append(lead)
        for entries in by_nif.values():
            entries.sort(key=lambda x:(x['band'],x.get('discount',0),-x['impact'],-x.get('temporal',0),-x.get('materiality',0),kind_order[x['kind']],x['key']))
            for order,lead in enumerate(entries): lead['diversity']=order
        by_buyer=defaultdict(list)
        for lead in leads: by_buyer[lead['buyer']].append(lead)
        for entries in by_buyer.values():
            entries.sort(key=lambda x:(x['band'],x.get('discount',0),-x['impact'],-x.get('temporal',0),-x.get('materiality',0),kind_order[x['kind']],x['key']))
            for order,lead in enumerate(entries): lead['buyer_repeat']=order
        by_object=defaultdict(list)
        for lead in leads:
            if lead.get('object_cluster'): by_object[lead['object_cluster']].append(lead)
        for entries in by_object.values():
            entries.sort(key=lambda x:(x['band'],x.get('discount',0),-x['impact'],x['key']))
            for order,lead in enumerate(entries): lead['object_repeat']=order
        families=defaultdict(list)
        for lead in leads: families[lead['kind']].append(lead)
        for items in families.values():
            items.sort(key=lambda x:(x['band'],max(x['diversity'],x['buyer_repeat'],x.get('object_repeat',0)),x.get('discount',0),-x.get('temporal',0),-x.get('materiality',0),-x['impact'],-min(x['evidence'],20),x['key']))
            positions=defaultdict(int)
            for lead in items:
                lead['family_position']=positions[lead['band']];positions[lead['band']]+=1
        leads.sort(key=lambda x:(x['band'],x['family_position'],kind_order[x['kind']]))
        for lead in leads:
            lead['info']['editorial_ranking']={'basis':{'programme':'Incremento de cuota y de importe propio con cohortes comparables.','procurement':'Expedientes distintos en una misma ventana; el recuento se limita para el orden.','young':'Proximidad entre fechas registrales y concesión; se prioriza una segunda fecha registral más cercana.'}[lead['kind']], 'family_interleaving':True,'featured_band':lead['band']==0,'entity_repeat_position':lead['diversity'],'authority_repeat_position':lead['buyer_repeat'],'object_repeat_position':lead.get('object_repeat'),'support_cap':20 if lead['kind']=='procurement' else None,'routine_context_discount':bool(lead['info'].get('routine_context',False)),'shared_title_discount':lead['info'].get('retained_counterparties_same_title',0)>=3,'fiscal_prefix_discount':bool(lead['info'].get('fiscal_public_prefix',False)),'expected_scheme_discount':bool(lead['info'].get('expected_scheme_terms',False)),'temporal_band':lead.get('temporal'),'materiality_band':lead.get('materiality'),'not_confidence_or_irregularity':True}
        db.execute('DROP TABLE IF EXISTS discovery_lead_next')
        db.execute('''CREATE TABLE discovery_lead_next (key TEXT PRIMARY KEY,case_key TEXT NOT NULL,other_case_key TEXT NOT NULL,kind TEXT NOT NULL,
          nif TEXT NOT NULL,nombre TEXT NOT NULL,organismo TEXT NOT NULL,desde TEXT NOT NULL,hasta TEXT NOT NULL,evidence_count INTEGER NOT NULL,
          rank INTEGER NOT NULL,info_json TEXT NOT NULL)''')
        db.executemany('INSERT INTO discovery_lead_next VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',[(l['key'],l['case'],l['other'],l['kind'],l['nif'],l['name'],l['authority'],l['start'],l['end'],l['evidence'],rank,json.dumps(l['info'],ensure_ascii=False,separators=(',',':'))) for rank,l in enumerate(leads)])
        db.execute('DROP TABLE IF EXISTS discovery_lead')
        db.execute('ALTER TABLE discovery_lead_next RENAME TO discovery_lead')
        db.execute('CREATE INDEX discovery_lead_rank ON discovery_lead(rank)')
        method={'programme_eligibility':'positive recipient growth, >=3 recipients/grants both years, >=50% prior pool','programme_featured':'>=5 recipients both years, >=70% prior pool, no public fiscal prefix','procurement_featured':'>=5 folders, all award dates, >=2 dates, specific object terms, no routine or shared title across >=3 retained counterparties','registry_featured':'nonstructural registry event <=365 days after award, >=5000 EUR, no creation/employment/covid context','ordering':'interleave families within featured bands; diversify entities, exact source authorities and buyer/object clusters; cap procurement support at 20','limits':'editorial ordering, not confidence, legal eligibility or wrongdoing'}
        values={'discovery_version':VERSION,'discovery_algorithm_build':revision,'discovery_method':json.dumps(method,ensure_ascii=False,separators=(',',':')),'discovery_at':datetime.now(timezone.utc).isoformat(),'discovery_case_at':meta.get('case_projection_at',''),'discovery_generation':meta['detector_generation'],'discovery_programme_revision':meta['programme_share_revision'],'discovery_procurement_revision':placsp['procurement_legacy_lead_revision'],'discovery_borme_generation':borme.get('generado_en',''),'discovery_registry_scope_id':str(scope)}
        db.executemany('INSERT OR REPLACE INTO meta(key,value) VALUES (?,?)',values.items())
        db.execute('RELEASE discovery')
        return len(leads)
    except Exception:
        db.execute('ROLLBACK TO discovery'); db.execute('RELEASE discovery'); raise


def main() -> None:
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--db',type=Path,required=True);parser.add_argument('--revision',default='');args=parser.parse_args()
    if not args.db.is_file(): parser.error('Database file does not exist')
    with sqlite3.connect(args.db) as db: print(f'{materialize(db,args.revision)} pistas de descubrimiento')


if __name__=='__main__': main()
