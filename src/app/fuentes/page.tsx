import Link from "next/link";
import { PageIntro, SetupNeeded } from "@/components/setup-needed";
import { ExternalLink } from "@/components/facts";
import { guard } from "@/lib/db";
import { sourceStatus } from "@/lib/official-sources";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata(
  "/fuentes",
  "Fuentes oficiales y cobertura de los datos",
  "Comprueba cuándo se consultaron la BDNS y otros registros públicos, qué datos se obtuvieron y qué límites tiene cada consulta.",
);

const names: Record<string,string> = {grants:"BDNS · concesiones recientes",call:"BDNS · convocatoria y documentos",sanctions:"BDNS · sanciones",invente:"INVENTE · entidades",oci:"OCI · autorizaciones"};
const dateTime = (value:string) => {const parsed=new Date(value);return Number.isNaN(parsed.valueOf()) ? value : `${new Intl.DateTimeFormat('es-ES',{dateStyle:'medium',timeStyle:'short',timeZone:'UTC'}).format(parsed)} UTC`;};
const coverageText = (coverage: Record<string,unknown>) => {
  const count = typeof coverage.returned === "number" ? coverage.returned.toLocaleString("es-ES") : "—";
  if (coverage.bounded) return `${count} registros en la página consultada; el servicio declara ${Number(coverage.reported_total ?? 0).toLocaleString("es-ES")} en total. Se conservaron ${Number(coverage.retained_legal_entities ?? 0).toLocaleString("es-ES")} registros con identificador de entidad jurídica válido.`;
  if (typeof coverage.documents === "number") return `${coverage.documents} referencias de documentos y ${coverage.announcements} anuncios. No se descargaron documentos.`;
  return `${count} registros en la respuesta. ${coverage.requested_asof ? `Fecha solicitada: ${coverage.requested_asof === 'current' ? 'actual' : coverage.requested_asof}.` : ""}`;
};
const SourcesPage = async () => {
  const status=await guard(() => sourceStatus());
  if (status === "missing") return <SetupNeeded />;
  const revision = process.env.FARO_BUILD_SHA;
  return <>
    <PageIntro eyebrow="Fuentes" title="Que conste en acta."><p>Aquí puedes ver qué fuentes consultamos, cuándo y hasta dónde llegan. Una consulta parcial no demuestra ausencia de registros.</p></PageIntro>
    <p className="text-sm text-muted">Revisión de la aplicación: <span className="font-mono">{revision?.slice(0, 8) || "No indicada"}</span>. Los conjuntos históricos y las consultas oficiales recientes se conservan por separado.</p>
    {revision && <details className="mt-2 text-xs text-muted"><summary className="cursor-pointer">Trazabilidad de la aplicación</summary><p className="mt-1 break-all">Revisión completa: {revision}</p></details>}
    {status.length ? <ol className="mt-5 grid gap-3">{status.map((item) => <li key={`${item.kind}:${item.scope}`} className="rounded-xl border border-line bg-elev p-4">
      <h2 className="font-semibold">{names[item.kind] ?? item.kind}</h2>
      {item.success ? <><p className="mt-1 text-sm text-muted">Última consulta correcta: {dateTime(item.success.at)}{item.success.asof ? ` · fecha solicitada ${item.success.asof}` : ""}. {item.success.url ? <ExternalLink href={item.success.url}>{item.kind === 'invente' ? 'Referencia del servicio SOAP' : 'Consulta oficial'}</ExternalLink> : "Enlace no disponible"}</p>
        <details className="mt-1 text-xs text-muted"><summary className="cursor-pointer">Trazabilidad de esta consulta</summary><p className="mt-1 break-all">SHA-256: {item.success.sha256}</p><p>La fecha solicitada y el enlace, cuando están disponibles, se muestran arriba.</p></details>
        <p className="mt-1 text-sm text-muted">Cobertura: {coverageText(item.success.coverage)}</p></> : <p className="mt-1 text-sm text-muted">Todavía no hay una consulta correcta guardada.</p>}
      {item.attempt?.status === "error" ? <p className="mt-2 text-sm text-terra">Último intento fallido: {dateTime(item.attempt.at)}. {item.success && "Se conserva el último resultado correcto. "}{item.attempt.message}</p> : null}
    </li>)}</ol> : <p className="mt-5 text-sm text-muted">Las fuentes oficiales adicionales aún no se han consultado.</p>}
    <p className="mt-5 text-sm"><Link href="/fuentes/concesiones" className="text-accent underline">Explorar la página de concesiones recientes</Link></p>
    <p className="mt-5 text-sm text-muted">INVENTE no acredita porcentaje de titularidad ni continuidad histórica. OCI publica autorizaciones por nombre sin NIF; no se usan como identidad confirmada. Los documentos de convocatoria enlazados son referencias, no descargas verificadas.</p>
    <p className="mt-4 text-sm"><Link href="/alertas" className="text-accent underline">Volver a investigaciones</Link></p>
  </>;
};
export default SourcesPage;
