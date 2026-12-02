import Link from "next/link";
import { notFound } from "next/navigation";
import { PageIntro, SetupNeeded } from "@/components/setup-needed";
import { CaseNotes } from "@/components/case-notes";
import { ExternalLink } from "@/components/facts";
import { guard } from "@/lib/db";
import { DETECTOR_LINKS, FAMILY_LABELS, getCase } from "@/lib/cases";
import { formatDate, formatEuro, formatNumber } from "@/lib/format";

const CasePage = async ({ params }: { params: Promise<{key:string}> }) => {
  const { key } = await params;
  const loaded = await guard(() => getCase(key));
  if (loaded === "missing") return <SetupNeeded />;
  if (!loaded) notFound();
  const {record, evidence, metadata, grants, contractRefs, pieces, lineage, legacyMeta, sourceRefs, verifiedFacts, programmeEvidence, registryEvidence, sanctionEvidence, leadWindows} = loaded;
  return <>
    <PageIntro eyebrow="Caso para revisar" title={record.name}>
      <p>{record.nif} · {record.authority} · {formatDate(record.date)} – {formatDate(record.endDate)}</p>
    </PageIntro>
    <p className="rounded-xl border border-line bg-subtle p-4 text-sm text-muted">{record.reason}</p>
    <p className="mt-5 text-sm">{record.kind === 'procurement_lead' ? 'Agrupación de expedientes para comprobar' : <>{record.kind === "minor" ? "Importe histórico de contratos (base no verificada)" : `Importe concedido de ${formatNumber(record.grantCount)} concesiones distintas`}: {formatEuro(record.amount)}</>}
      {record.beneficiaryId ? <> · <Link className="text-accent underline" href={`/beneficiarios/${record.beneficiaryId}`}>Ficha del beneficiario</Link></> : null}</p>
    {grants.length > 0 ? <div className="mt-4 text-sm"><p>Concesiones de este caso (se muestran hasta 12):</p><ul className="mt-1">{grants.slice(0,12).map((grant) => <li key={String(grant.id)}><Link className="text-accent underline" href={`/concesiones/${grant.id}`}>Concesión {String(grant.id)}</Link> · {formatDate(String(grant.fecha ?? ""))} · {formatEuro(typeof grant.importe === "number" ? grant.importe : null)}</li>)}</ul></div> : null}
    {record.kind === "minor" ? <p className="mt-4 text-sm text-muted">{lineage.length ? "Agrupación archivada de una generación anterior; tipo y base no verificados." : "Agrupación de contratos menores; consulta las fuentes para comprobar tipo y base."} Las piezas son una muestra y el importe no se suma a concesiones. La exportación conserva las referencias disponibles y, cuando existe, la identificación original del archivo histórico.</p> : null}
    {leadWindows.length ? <section className="mt-5"><h2 className="font-display text-lg font-bold">Ventanas de expedientes compartidos</h2><p className="mt-1 text-sm text-muted">Cada ventana abarca como máximo 90 días; el periodo conjunto puede ser mayor. La exportación incluye todas las ventanas y sus referencias.</p><ul className="mt-2 grid gap-1 text-sm">{leadWindows.slice(0,12).map((w)=><li key={String(w.window_key)}>{formatDate(String(w.desde))} – {formatDate(String(w.hasta))} · {formatNumber(Number(w.n))} expedientes</li>)}</ul></section> : null}
    <h2 className="mt-8 font-display text-lg font-bold">Referencias de los detectores</h2>
    <p className="mt-1 text-sm text-muted">Se muestran hasta 12 de {formatNumber(evidence.length)} referencias. La exportación incluye todas las referencias disponibles para esta concesión. Algunos detectores conservan solo una muestra de concesiones; una referencia no verifica identidad ni implica corroboración independiente.</p>
    <ul className="mt-3 grid gap-2">{evidence.slice(0,12).map((e) => <li key={`${e.detector}-${e.detectorId}-${e.grantId}`} className="rounded-lg border border-line p-3 text-sm">
      {FAMILY_LABELS[e.family] ?? e.family} · {DETECTOR_LINKS[e.detector] ? <Link className="text-accent underline" href={DETECTOR_LINKS[e.detector]}>{e.detector}</Link> : e.detector}{e.detectorId !== 0 ? ` · indicador ${e.detectorId}` : ""}
    </li>)}</ul>
    {verifiedFacts.length ? <section className="mt-6"><h2 className="font-display text-lg font-bold">Hechos externos verificados</h2>
      <ul className="mt-2 grid gap-1 text-sm">{verifiedFacts.map((fact, index) => <li key={`${String(fact.source_id)}-${index}`}>
        {String(fact.kind)} · concesión {String(fact.grant_id)} · {formatDate(String(fact.fecha))} · {fact.source_url ? <ExternalLink href={String(fact.source_url)}>{String(fact.source_id)}</ExternalLink> : <span>Fuente omitida por privacidad</span>}
      </li>)}</ul>
    </section> : null}
    {programmeEvidence.length ? <section className="mt-6"><h2 className="font-display text-lg font-bold">Cuota observada en la convocatoria</h2><p className="mt-1 text-sm text-muted">Subvenciones registradas en dos años completos consecutivos para destinatarios presentes en ambos; no son pagos ni una fuente independiente.</p><ul className="mt-2 grid gap-2 text-sm">{programmeEvidence.map((item)=><li key={String(item.key)}><Link className="text-accent underline" href={`/convocatorias/${item.call_id}`}>Convocatoria {String(item.call_id)}</Link> · {String(item.anio_anterior)}: {(Number(item.cuota_anterior)*100).toFixed(1)} % de {formatEuro(Number(item.total_anterior))} · {String(item.anio_actual)}: {(Number(item.cuota_actual)*100).toFixed(1)} % de {formatEuro(Number(item.total_actual))}. Los IDs de concesión del destinatario se incluyen en la exportación.</li>)}</ul></section> : null}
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
    <CaseNotes record={record} evidence={evidence} metadata={metadata} grants={grants} contractRefs={contractRefs} pieces={pieces} lineage={lineage} legacyMeta={legacyMeta} sourceRefs={sourceRefs} verifiedFacts={verifiedFacts} />
    <p className="mt-5 text-sm"><Link href={record.priority !== "contexto" ? "/alertas" : record.quality === "concesion_identificada" ? "/alertas?scope=context" : "/alertas?scope=verify"} className="text-accent underline">Volver a los casos</Link></p>
  </>;
};
export default CasePage;
