import { ExternalLink } from "@/components/facts";
import { callSources } from "@/lib/official-sources";
import { formatDate } from "@/lib/format";
import { redactPersonalIdentifiers } from "@/lib/redact-identifiers";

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
