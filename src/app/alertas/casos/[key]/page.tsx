import Link from "next/link";
import { notFound } from "next/navigation";
import { SetupNeeded } from "@/components/setup-needed";
import { CaseExport } from "@/components/case-export";
import { ExternalLink } from "@/components/facts";
import { guard } from "@/lib/db";
import { DETECTOR_LINKS, FAMILY_LABELS, getCase } from "@/lib/cases";
import { parsePageNumber } from "@/lib/page-number";
import { investigationHref, DETECTOR_LABELS } from "@/lib/case-labels";
import { formatDate, formatEuro, formatNumber } from "@/lib/format";
import { getDiscoveryForCase } from '@/lib/discovery';
import { ArrowLeft, ArrowUpRight, FolderOpen, Landmark } from "lucide-react";
import { CopyLink } from "@/components/copy-link";
import { Disclosure } from "./documents";
import { LeadSources, LeadSummary } from "./lead";

export const metadata = { title: "Pista de investigación" };

const percent=(value:unknown)=>`${new Intl.NumberFormat('es-ES',{minimumFractionDigits:1,maximumFractionDigits:1}).format(Number(value)*100)} %`;

const CasePage = async ({ params,searchParams }: { params: Promise<{key:string}>;searchParams:Promise<Record<string,string|string[]|undefined>> }) => {
  const { key } = await params;
  const search = await searchParams;
  const first = (value: string | string[] | undefined) => Array.isArray(value) ? value[0] ?? "" : value ?? "";
  const leadKey = first(search.lead);
  const loaded = await guard(() => getCase(key));
  if (loaded === "missing") return <SetupNeeded />;
  if (!loaded) notFound();
  const selected=leadKey ? await getDiscoveryForCase(leadKey,key) : null;
  const {record, evidence, metadata, grants, contractRefs, pieces, lineage, legacyMeta, sourceRefs, verifiedFacts, programmeEvidence, registryEvidence, sanctionEvidence, leadWindows, bidderEvidence, cpvEvidence} = loaded;
  const page = parsePageNumber(first(search.page));
  const scope = record.priority !== "contexto" ? "review" : record.quality === "concesion_identificada" ? "context" : "verify";
  const backHref = selected
    ? investigationHref({ page, filters: { kind: first(search.tipo), q: first(search.q), sort: first(search.orden) } })
    : investigationHref({ page, scope, detector: first(search.detector) });
  const fullContext = <>
    <p className="mt-5 text-sm">{selected?'Contexto completo del caso: ':''}{record.kind === 'procurement_lead' ? 'Agrupación de expedientes para comprobar' : record.kind === 'single_bidder' ? 'Comparación de ofertas por verificar' : record.kind === 'procurement_cpv' ? <>Importe adjudicado sin IVA, contando cada expediente una vez: {formatEuro(record.amount)}</> : <>{record.kind === "minor" ? "Importe histórico de contratos (base no verificada)" : `Importe concedido de ${formatNumber(record.grantCount)} concesiones distintas`}: {formatEuro(record.amount)}</>}
      {record.beneficiaryId ? <> · <Link className="text-accent underline" href={`/beneficiarios/${record.beneficiaryId}`}>Ficha del beneficiario</Link></> : null}</p>
    {grants.length > 0 ? <div className="mt-4 text-sm"><p>Concesiones de este caso (se muestran hasta 12):</p><ul className="mt-1">{grants.slice(0,12).map((grant) => <li key={String(grant.id)}><Link className="text-accent underline" href={`/concesiones/${grant.id}`}>Concesión {String(grant.id)}</Link> · {formatDate(String(grant.fecha ?? ""))} · {formatEuro(typeof grant.importe === "number" ? grant.importe : null)}</li>)}</ul></div> : null}
    {record.kind === "minor" ? <p className="mt-4 text-sm text-muted">{lineage.length ? "Agrupación archivada de una generación anterior; tipo y base no verificados." : "Agrupación de contratos menores; consulta las fuentes para comprobar tipo y base."} Las piezas son una muestra y el importe no se suma a concesiones. La exportación conserva las referencias disponibles y, cuando existe, la identificación original del archivo histórico.</p> : null}
    {leadWindows.length ? <section className="mt-5"><h2 className="font-display text-lg font-bold">Ventanas de expedientes compartidos</h2><p className="mt-1 text-sm text-muted">Cada ventana abarca como máximo 90 días; el periodo conjunto puede ser mayor. La exportación incluye todas las ventanas y sus referencias.</p><ul className="mt-2 grid gap-1 text-sm">{leadWindows.slice(0,12).map((w)=><li key={String(w.window_key)}>{formatDate(String(w.desde))} – {formatDate(String(w.hasta))} · {formatNumber(Number(w.n))} expedientes</li>)}</ul></section> : null}
    {bidderEvidence.length ? <section className="mt-5"><h2 className="font-display text-lg font-bold">Ofertas frente a pares observados</h2><p className="mt-1 text-sm text-muted">Se comparan adjudicaciones retenidas de beneficiarios BDNS con el mismo DIR3, tipo, CPV de proyecto, procedimiento y año. No representan todos los anuncios de contratación.</p><ul className="mt-2 grid gap-2 text-sm">{bidderEvidence.map((item)=>{const refs=Array.isArray(item.items) ? item.items as Record<string,unknown>[] : [];return <li key={String(item.key)}>{String(item.anio)} · CPV {String(item.cpv)} · procedimiento {String(item.procedimiento)}: {formatNumber(Number(item.target_single_count))} de {formatNumber(Number(item.target_count))} adjudicaciones del beneficiario con una oferta; {formatNumber(Number(item.peer_single_count))} de {formatNumber(Number(item.peer_count))} entre los pares observados. La exportación incluye las referencias de toda la comparación.<ul className="mt-1">{refs.filter((ref)=>ref.rol==='target' && String(ref.url ?? '').startsWith('https://')).slice(0,12).map((ref,index)=><li key={`${String(ref.entrada_id)}-${index}`}><ExternalLink href={String(ref.url)}>Expediente {String(ref.expediente)}</ExternalLink> · {formatDate(String(ref.fecha))} · {String(ref.ofertas)} ofertas</li>)}</ul></li>;})}</ul></section> : null}
    {cpvEvidence.length ? <section className="mt-5"><h2 className="font-display text-lg font-bold">Ventanas de contratos por CPV</h2><p className="mt-1 text-sm text-muted">Cada ventana por CPV de proyecto abarca como máximo 90 días. Las ventanas que comparten expedientes se agrupan; el periodo total puede ser mayor. La exportación conserva cada ventana y sus expedientes.</p>{cpvEvidence.map((item)=>{const windows=Array.isArray(item.windows)?item.windows as Record<string,unknown>[]:[];const refs=Array.isArray(item.items)?item.items as Record<string,unknown>[]:[];return <div key={String(item.key)} className="mt-2 text-sm"><ul>{windows.slice(0,12).map((window)=><li key={String(window.window_key)}>CPV {String(window.cpv)} · {formatDate(String(window.desde))} – {formatDate(String(window.hasta))} · {String(window.n)} expedientes</li>)}</ul><ul className="mt-2">{refs.filter((ref)=>String(ref.url ?? '').startsWith('https://')).slice(0,12).map((ref,index)=><li key={`${String(ref.entrada_id)}-${index}`}><ExternalLink href={String(ref.url)}>Expediente {String(ref.expediente)}</ExternalLink> · {formatEuro(Number(ref.importe_sin_iva))} sin IVA</li>)}</ul></div>;})}</section> : null}
    <h2 className="mt-8 font-display text-lg font-bold">Referencias de los detectores</h2>
    <p className="mt-1 text-sm text-muted">Se muestran hasta 12 de {formatNumber(evidence.length)} referencias. La exportación incluye las referencias disponibles para este caso. Una referencia no verifica identidad ni implica corroboración independiente.</p>
    <ul className="mt-3 grid gap-2">{evidence.slice(0,12).map((e) => <li key={`${e.detector}-${e.detectorId}-${e.grantId}`} className="rounded-lg border border-line p-3 text-sm">
      {FAMILY_LABELS[e.family] ?? e.family} · {DETECTOR_LINKS[e.detector] ? <Link className="text-accent underline" href={DETECTOR_LINKS[e.detector]}>{DETECTOR_LABELS[e.detector] ?? e.detector}</Link> : DETECTOR_LABELS[e.detector] ?? e.detector}{e.detectorId !== 0 ? ` · indicador ${e.detectorId}` : ""}
    </li>)}</ul>
    {verifiedFacts.length ? <section className="mt-6"><h2 className="font-display text-lg font-bold">Hechos externos verificados</h2>
      <ul className="mt-2 grid gap-1 text-sm">{verifiedFacts.map((fact, index) => <li key={`${String(fact.source_id)}-${index}`}>
        {String(fact.kind)} · concesión {String(fact.grant_id)} · {formatDate(String(fact.fecha))} · {fact.source_url ? <ExternalLink href={String(fact.source_url)}>{String(fact.source_id)}</ExternalLink> : <span>Fuente omitida por privacidad</span>}
      </li>)}</ul>
    </section> : null}
    {programmeEvidence.length > 0 && (
      <section className="mt-6">
        <h2 className="font-display text-lg font-bold">Cuota observada en la convocatoria</h2>
        <p className="mt-1 text-sm text-muted">
          Comparamos las subvenciones registradas en dos años completos consecutivos para destinatarios presentes en ambos.
          Estos datos proceden del mismo archivo y no acreditan pagos.
        </p>
        <ul className="mt-2 grid gap-2 text-sm">
          {programmeEvidence.map((item) => (
            <li key={String(item.key)}>
              {!item.codigo_bdns ? "Convocatoria sin código BDNS" : item.code_count === 1 ? (
                <Link className="text-accent underline" href={`/convocatorias/${encodeURIComponent(String(item.codigo_bdns))}`}>
                  Convocatoria {String(item.codigo_bdns)}
                </Link>
              ) : `Código BDNS ${item.codigo_bdns} compartido por varias convocatorias`}
              {" · "}{String(item.anio_anterior)}: {percent(item.cuota_anterior)} de {formatEuro(Number(item.total_anterior))}
              {" · "}{String(item.anio_actual)}: {percent(item.cuota_actual)} de {formatEuro(Number(item.total_actual))}.
              La exportación incluye los identificadores de las concesiones del destinatario.
            </li>
          ))}
        </ul>
      </section>
    )}
    {registryEvidence.length ? <section className="mt-6"><h2 className="font-display text-lg font-bold">Anuncio registral para comprobar</h2><p className="mt-1 text-sm text-muted">El NIF aparece en un anuncio clasificado como extinción anterior a la concesión. Su papel en el anuncio, la sucesión y la elegibilidad requieren comprobación.</p><ul className="mt-2 grid gap-1 text-sm">{registryEvidence.slice(0,12).map((item,index)=><li key={`${String(item.cve)}-${String(item.anuncio)}-${index}`}>{String(item.source_url).startsWith('https://') ? <ExternalLink href={String(item.source_url)}>{String(item.cve)}</ExternalLink> : 'Fuente no disponible'} · publicación {formatDate(String(item.fecha_publicacion))}</li>)}</ul></section> : null}
    {sanctionEvidence.length ? <section className="mt-6"><h2 className="font-display text-lg font-bold">Intervalo sancionador por comprobar</h2><p className="mt-1 text-sm text-muted">Una concesión coincide en fecha y NIF con un intervalo publicado en las páginas consultadas. La aplicabilidad, el alcance y la situación jurídica requieren verificación.</p><ul className="mt-2 grid gap-1 text-sm">{sanctionEvidence.slice(0,12).map((item,index)=><li key={`${String(item.fingerprint)}-${String(item.grant_id)}-${index}`}><Link className="text-accent underline" href={`/concesiones/${item.grant_id}`}>Concesión {String(item.grant_id)}</Link> · {formatDate(String(item.start_date))} – {formatDate(String(item.end_date))} · {item.scope_relation === 'misma_convocatoria' ? 'misma convocatoria registrada en la sanción' : 'convocatoria distinta o no indicada'}{String(item.source_url).startsWith('https://') ? <> · <ExternalLink href={String(item.source_url)}>Consulta oficial</ExternalLink></> : null}</li>)}</ul></section> : null}
    {(sourceRefs.some((ref) => ref.url.startsWith("https://")) || contractRefs.some((ref) => String(ref.url ?? "").startsWith("https://"))) ? <section className="mt-6">
      <h2 className="font-display text-lg font-bold">Fuentes publicadas</h2>
      <p className="mt-1 text-sm text-muted">Se muestran hasta 12 enlaces; la exportación incluye las referencias disponibles.</p>
      <ul className="mt-2 grid gap-1 text-sm">
        {sourceRefs.filter((ref) => ref.url.startsWith("https://")).slice(0,12).map((ref, index) => <li key={`${ref.detector}-${ref.id}-${index}`}><ExternalLink href={ref.url}>{ref.cve || `Fuente ${ref.detector} ${ref.id}`}</ExternalLink></li>)}
        {contractRefs.filter((ref) => String(ref.url ?? "").startsWith("https://")).slice(0,12).map((ref,index) => <li key={`${String(ref.entrada_id ?? ref.id)}-${index}`}><ExternalLink href={String(ref.url)}>Contrato {String(ref.expediente ?? "")} {String(ref.lote ?? "")}</ExternalLink>{ref.fecha_tipo ? ` · ${String(ref.fecha_tipo)} ${formatDate(String(ref.fecha_contrato ?? ''))}` : ''}</li>)}
      </ul>
    </section> : null}
  </>;
  const lead = selected?.lead;
  const category = lead?.kind === "programme" ? "Cuota en convocatoria" :
    lead?.kind === "procurement" ? "Contratación" : lead ? "Registro y concesión" :
    record.kind === "grant" ? "Subvenciones" : "Contratos públicos";
  const subject = lead?.info.call_title || lead?.info.object || lead?.info.grant_title;
  const period = record.date === record.endDate ? formatDate(record.date) : `${formatDate(record.date)} – ${formatDate(record.endDate)}`;
  return (
    <article className="mx-auto max-w-5xl wrap-anywhere">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <Link href={selected ? `${backHref}#pistas-destacadas` : backHref} className="inline-flex min-h-10 items-center gap-2 text-sm font-bold hover:text-accent">
          <ArrowLeft size={17} aria-hidden /> {selected ? "Pistas" : "Casos"}
        </Link>
        <div className="flex flex-wrap items-center gap-3 sm:gap-5">
          <CopyLink />
          <CaseExport record={record} evidence={evidence} metadata={{...metadata,selectedDiscovery:selected}} grants={grants} contractRefs={contractRefs} pieces={pieces} lineage={lineage} legacyMeta={legacyMeta} sourceRefs={sourceRefs} verifiedFacts={verifiedFacts} />
        </div>
      </div>
      <header className="mt-6 mb-6 sm:mt-8 sm:mb-8">
        <p className="eyebrow">{category}</p>
        <h1 className="mt-2 text-3xl leading-tight text-balance font-black tracking-[-.05em] sm:text-5xl">{record.name}</h1>
        {!!subject && (String(subject).length > 170
          ? <details className="mt-3 max-w-3xl text-muted">
              <summary className="cursor-pointer font-semibold text-accent">{lead?.kind === "procurement" ? "Objeto del contrato" : "Título de la convocatoria"}</summary>
              <p className="mt-1">{String(subject)}</p>
            </details>
          : <p className="mt-3 max-w-3xl leading-snug text-muted sm:text-lg">{String(subject)}</p>)}
      </header>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)] lg:gap-10">
        <section aria-label="Resumen" className="min-w-0 rounded-lg border border-ink bg-elev p-5 shadow-[3px_3px_0_var(--ink)] sm:p-7">
          {selected ? <LeadSummary selected={selected} /> : <p>{record.reason}</p>}
        </section>
        <aside className="min-w-0 self-start text-sm">
          <h2 className="flex items-center gap-2 text-base font-bold"><Landmark size={18} aria-hidden className="text-accent" /> Organismo</h2>
          <p className="mt-2 font-semibold">{lead?.authority || record.authority}</p>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
            {record.nif && <span className="font-mono text-xs text-muted">NIF {record.nif}</span>}
            {record.beneficiaryId && <Link href={`/beneficiarios/${record.beneficiaryId}`} className="inline-flex items-center gap-1 font-bold text-accent hover:underline">
              Ver beneficiario <ArrowUpRight size={16} aria-hidden />
            </Link>}
          </div>
        </aside>
      </div>
      <section className="mt-9 border-t-2 border-ink sm:mt-11" aria-label="Documentación">
        {selected ? <>
          <LeadSources selected={selected} />
          <Disclosure title="Contexto del caso e indicadores" icon={FolderOpen}>
            <p>{record.authority} · {period}</p>
            {fullContext}
          </Disclosure>
        </> : <><p className="mt-4">{period}</p>{fullContext}</>}
      </section>
    </article>
  );
};
export default CasePage;
