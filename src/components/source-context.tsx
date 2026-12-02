import Link from "next/link";
import { ExternalLink } from "@/components/facts";
import { beneficiarySources, callSources } from "@/lib/official-sources";
import { InstrumentBadge } from "@/components/instrument-badge";
import { formatDate, formatEuro, formatNumber } from "@/lib/format";
import { redactPersonalIdentifiers } from "@/lib/redact-identifiers";

export const BeneficiarySourceContext = async ({nif}:{nif:string}) => {
  const data=await beneficiarySources(nif);
  if (!data || !(data.inventory.total || data.sanctions.total || data.grants.total)) return null;
  return <section className="mt-8 rounded-xl border border-line bg-subtle p-4 text-sm">
    <h2 className="font-display text-lg font-bold">Fuentes oficiales adicionales</h2>
    <p className="mt-1 text-muted">Coincidencias por NIF en consultas guardadas; la cobertura puede ser parcial. <Link className="text-accent underline" href="/fuentes">Ver cobertura</Link>.</p>
    {data.inventory.total ? <div className="mt-3"><p className="font-medium">INVENTE · {formatNumber(data.inventory.total)} coincidencias; se muestran hasta 12</p>
      <ul className="mt-1 text-muted">{data.inventory.rows.map((r) => <li key={`${String(r.source_id)}-${String(r.requested_asof)}`}>{redactPersonalIdentifiers(String(r.name))} · {String(r.source_id)} · {r.requested_asof ? `fecha solicitada ${String(r.requested_asof)}` : "consulta actual"} · consulta {String(r.attempted_at)}{r.dir3 ? ` · DIR3 ${String(r.dir3)}` : ""}</li>)}</ul>
      <p className="text-muted">Es una observación puntual; no determina porcentaje de titularidad ni continuidad histórica.</p></div> : null}
    {data.sanctions.total ? <div className="mt-3"><p className="font-medium">Sanciones · {formatNumber(data.sanctions.total)} registros; se muestran hasta 12</p>
      <ul className="mt-1 text-muted">{data.sanctions.rows.map((r) => <li key={String(r.fingerprint)}>Convocatoria {String(r.call_number ?? "—")} · intervalo {formatDate(String(r.start_date ?? ""))} – {formatDate(String(r.end_date ?? ""))} · consulta {String(r.attempted_at)}</li>)}</ul>
      <p className="text-muted">La aplicabilidad a una concesión concreta debe comprobarse.</p></div> : null}
    {data.grants.total ? <div className="mt-3"><p className="font-medium">Concesiones recientes · {formatNumber(data.grants.total)} registros; se muestran hasta 12</p>
      <ul className="mt-1 grid gap-2 text-muted">{data.grants.rows.map((r) => <li key={String(r.grant_id)} className="flex flex-wrap items-center gap-x-1.5 gap-y-1"><span>ID {String(r.grant_id)}</span><span aria-hidden="true">·</span><span>convocatoria {String(r.call_number ?? "—")}</span><span aria-hidden="true">·</span><span>{formatDate(String(r.grant_date ?? ""))}</span><span aria-hidden="true">·</span>{r.instrument ? <InstrumentBadge value={String(r.instrument)} /> : <span>Instrumento no indicado</span>}<span aria-hidden="true">·</span><span className="tabular-nums">importe nominal {formatEuro(typeof r.amount === "number" ? r.amount : null)}</span><span aria-hidden="true">·</span><span>consulta {String(r.attempted_at)}</span></li>)}</ul>
      <p className="text-muted">Estos registros no se suman a los totales del volcado histórico.</p></div> : null}
  </section>;
};

export const CallSourceContext = async ({number}:{number:string}) => {
  const data=await callSources(number);
  if (!data) return null;
  return <section className="mt-8 rounded-xl border border-line bg-subtle p-4 text-sm">
    <h2 className="font-display text-lg font-bold">Datos oficiales de la convocatoria</h2>
    <p className="mt-1 text-muted">Metadatos consultados el {data.at}. La información puede haber cambiado desde la publicación original.</p>
    <p className="mt-2 text-muted">Procedimiento: {redactPersonalIdentifiers(String(data.metadata.tipo || "No indicado"))} · Régimen: {redactPersonalIdentifiers(String(data.metadata.reglamento || "No indicado"))}</p>
    <p className="text-muted">Plazo registrado: {formatDate(String(data.metadata.inicio || ""))} – {formatDate(String(data.metadata.fin || ""))} · {data.announcements} anuncios.</p>
    <p className="mt-2 text-muted">Los enlaces son referencias; no se ha verificado la descarga ni el contenido de los documentos.</p>
    <ul className="mt-2 grid gap-1">{data.docs.map((doc) => <li key={doc.id}>{doc.url ? <ExternalLink href={doc.url}>{doc.name || `Documento ${doc.id}`}</ExternalLink> : doc.name || `Documento ${doc.id}`} · publicado {formatDate(doc.published)} · modificado {formatDate(doc.modified)}</li>)}</ul>
  </section>;
};
