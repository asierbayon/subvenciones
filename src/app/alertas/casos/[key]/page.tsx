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
  const {record, evidence, metadata, grants, contractRefs, pieces, lineage, legacyMeta, sourceRefs, verifiedFacts} = loaded;
  return <>
    <PageIntro eyebrow="Caso para revisar" title={record.name}>
      <p>{record.nif} · {record.authority} · {formatDate(record.date)} – {formatDate(record.endDate)}</p>
    </PageIntro>
    <p className="rounded-xl border border-line bg-subtle p-4 text-sm text-muted">{record.reason}</p>
    <p className="mt-5 text-sm">{record.kind === 'procurement_lead' ? 'Agrupación de expedientes para comprobar' : <>{record.kind === "minor" ? "Importe histórico de contratos (base no verificada)" : `Importe concedido de ${formatNumber(record.grantCount)} concesiones distintas`}: {formatEuro(record.amount)}</>}
      {record.beneficiaryId ? <> · <Link className="text-accent underline" href={`/beneficiarios/${record.beneficiaryId}`}>Ficha del beneficiario</Link></> : null}</p>
    {grants.length > 0 ? <div className="mt-4 text-sm"><p>Concesiones de este caso (se muestran hasta 12):</p><ul className="mt-1">{grants.slice(0,12).map((grant) => <li key={String(grant.id)}><Link className="text-accent underline" href={`/concesiones/${grant.id}`}>Concesión {String(grant.id)}</Link> · {formatDate(String(grant.fecha ?? ""))} · {formatEuro(typeof grant.importe === "number" ? grant.importe : null)}</li>)}</ul></div> : null}
    {record.kind === "minor" ? <p className="mt-4 text-sm text-muted">{lineage.length ? "Agrupación archivada de una generación anterior; tipo y base no verificados." : "Agrupación de contratos menores; consulta las fuentes para comprobar tipo y base."} Las piezas son una muestra y el importe no se suma a concesiones. La exportación conserva las referencias disponibles y, cuando existe, la identificación original del archivo histórico.</p> : null}
    <h2 className="mt-8 font-display text-lg font-bold">Referencias de los detectores</h2>
    <p className="mt-1 text-sm text-muted">Se muestran hasta 12 de {formatNumber(evidence.length)} referencias. La exportación incluye todas las referencias disponibles para esta concesión. Algunos detectores conservan solo una muestra de concesiones; una referencia no verifica identidad ni implica corroboración independiente.</p>
    <ul className="mt-3 grid gap-2">{evidence.slice(0,12).map((e) => <li key={`${e.detector}-${e.detectorId}-${e.grantId}`} className="rounded-lg border border-line p-3 text-sm">
      {FAMILY_LABELS[e.family] ?? e.family} · {DETECTOR_LINKS[e.detector] ? <Link className="text-accent underline" href={DETECTOR_LINKS[e.detector]}>{e.detector}</Link> : e.detector}{e.detector !== "case_verified_fact" && e.detector !== 'procurement_legacy_lead' ? ` · indicador ${e.detectorId}` : ""}
    </li>)}</ul>
    {verifiedFacts.length ? <section className="mt-6"><h2 className="font-display text-lg font-bold">Hechos externos verificados</h2>
      <ul className="mt-2 grid gap-1 text-sm">{verifiedFacts.map((fact, index) => <li key={`${String(fact.source_id)}-${index}`}>
        {String(fact.kind)} · concesión {String(fact.grant_id)} · {formatDate(String(fact.fecha))} · {fact.source_url ? <ExternalLink href={String(fact.source_url)}>{String(fact.source_id)}</ExternalLink> : <span>Fuente omitida por privacidad</span>}
      </li>)}</ul>
    </section> : null}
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
