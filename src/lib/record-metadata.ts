import type { Metadata } from "next";
import type { Beneficiario, Concesion, Convocatoria } from "@/lib/queries";
import { formatDate, formatEuroExact, formatNumber, shorten } from "@/lib/format";
import { shortInstrumentLabel } from "@/lib/instrument-label";
import { redactPersonalIdentifiers } from "@/lib/redact-identifiers";
import { pageMetadata } from "@/lib/seo";

export const unlistedRecord = (title: string): Metadata => ({
  title,
  robots: { index: false, follow: true },
});

const clean = (text: string) => redactPersonalIdentifiers(text).replace(/\s+/g, " ").trim();
const count = (n: number) => `${formatNumber(n)} ${n === 1 ? "concesión" : "concesiones"}`;

// Only feature names associated with the legal-entity prefixes used by
// pipeline/authority_stats.py. A missing or masked tax ID is inconclusive.
function entityName(nif: string, name: string) {
  if (!/^[ABCDEFGHJNPQRSUVW]\d{7}[A-Z0-9]$/i.test(nif)) return "";
  const label = clean(name);
  if (label.toUpperCase() === nif.toUpperCase() || label.includes("[identificador personal omitido]")) return "";
  return label;
}

export function beneficiaryMetadata(row: Beneficiario) {
  const name = entityName(row.nif, row.nombre);
  if (!name) return unlistedRecord("Beneficiario");
  return pageMetadata(
    `/beneficiarios/${row.id}`,
    `${shorten(name, 46)} · Ayudas públicas`,
    `El archivo recoge ${count(row.nConcesiones)} para ${shorten(name, 65)}. Consulta fechas, importes y organismos concedentes.`,
  );
}

export function grantMetadata(row: Concesion) {
  const name = entityName(row.nif, row.beneficiarioNombre);
  if (!name) return unlistedRecord("Concesión");
  const instrument = row.instrumento ? shortInstrumentLabel(clean(row.instrumento)) : "Concesión";
  const amount = row.importe == null ? "" : ` de ${formatEuroExact(row.importe)}`;
  const date = row.fecha ? ` el ${formatDate(row.fecha)}` : "";
  const agency = clean(row.organo || row.organismo);
  return pageMetadata(
    `/concesiones/${row.id}`,
    `${instrument}${amount} · ${shorten(name, 40)}`,
    `Concesión ${row.id} a ${shorten(name, 50)}${date}.${agency ? ` Organismo concedente · ${shorten(agency, 56)}` : ""}`,
  );
}

export function callMetadata(row: Convocatoria) {
  const title = clean(row.titulo || row.tituloCooficial) || "Convocatoria de ayudas";
  const agency = clean(row.organo || row.organismo);
  const date = row.fecha ? ` registrada el ${formatDate(row.fecha)}` : "";
  const activity = row.nConcesiones ? `${count(row.nConcesiones)} en el archivo` : "Sin concesiones en el archivo";
  return pageMetadata(
    `/convocatorias/${encodeURIComponent(row.codigoBdns)}`,
    `BDNS ${row.codigoBdns} · ${shorten(title, 52)}`,
    `Convocatoria ${row.codigoBdns}${date}. ${activity}.${agency ? ` Organismo · ${shorten(agency, 63)}` : ""}`,
  );
}
