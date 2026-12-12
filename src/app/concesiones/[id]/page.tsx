import { RelatedFinding } from "@/components/finding-links";
import type { Metadata } from "next";
import Link from "@/components/result-link";
import { notFound } from "next/navigation";
import { InstrumentBadge } from "@/components/instrument-badge";
import { Badge } from "@/components/ui/badge";
import { ExternalLink, Fact } from "@/components/facts";
import { PageIntro, SetupNeeded } from "@/components/setup-needed";
import { cache } from "react";
import { grantMetadata, unlistedRecord } from "@/lib/record-metadata";
import { guard } from "@/lib/db";
import { parseRecordId } from "@/lib/record-id";
import { formatDate, formatEuroExact } from "@/lib/format";
import { ContratosPublicos } from "@/components/contratos-publicos";
import { getConcesion, getConvocatoria, getPossibleMatchingGrants } from "@/lib/queries";
import { bdnsConvocatoriaUrl } from "@/lib/utils";

type Params = { id: string };

const linkClass =
  "font-medium text-accent underline decoration-accent/30 underline-offset-4 transition-colors hover:text-accent-strong hover:decoration-accent";

const loadConcesion = cache(getConcesion);

export const generateMetadata = async ({ params }: { params: Promise<Params> }): Promise<Metadata> => {
  const { id } = await params;
  const numeric = parseRecordId(id);
  if (numeric === null) {
    return unlistedRecord("Concesión");
  }
  const loaded = await guard(() => loadConcesion(numeric));
  if (loaded === "missing" || !loaded) {
    return unlistedRecord("Concesión");
  }
  return grantMetadata(loaded);
};

const ConcesionPage = async ({ params }: { params: Promise<Params> }) => {
  const { id } = await params;
  const numeric = parseRecordId(id);
  if (numeric === null) {
    notFound();
  }
  const loaded = await guard(async () => {
    const concesion = await loadConcesion(numeric);
    if (!concesion) {
      return null;
    }
    const convocatoria = concesion.codigoBdns ? await getConvocatoria(concesion.codigoBdns) : null;
    const posibles = await getPossibleMatchingGrants(numeric);
    return { concesion, convocatoria, posibles };
  });
  if (loaded === "missing") {
    return <SetupNeeded />;
  }
  if (!loaded) {
    notFound();
  }

  const row = loaded.concesion;
  const bases = row.urlBases.startsWith("http") ? row.urlBases : "";

  return (
    <>
      <PageIntro eyebrow="Concesión" title={formatEuroExact(row.importe)}>
        <p>
          Concedida el {formatDate(row.fecha)} a {row.beneficiarioNombre}. La ficha oficial de la BDNS corresponde a la
          convocatoria, no a cada pago.
        </p>
      </PageIntro>
      <RelatedFinding code={row.codigoBdns} grant={row.id} />
      {loaded.posibles.length > 0 ? (
        <p className="mb-5 rounded-xl border border-line bg-subtle px-4 py-3 text-sm text-muted">
          Otras concesiones comparten beneficiario, convocatoria, fecha, importe e instrumento. Son IDs distintos y cada uno cuenta por separado; esto no demuestra que sean copias. Hasta 20 IDs relacionados:{" "}
          {loaded.posibles.map((id, index) => (
            <span key={id}>{index > 0 ? ", " : ""}<Link className={linkClass} href={`/concesiones/${id}`}>{id}</Link></span>
          ))}.
        </p>
      ) : null}
      <div className="mb-5 flex flex-wrap gap-2">
        <InstrumentBadge tone="accent" value={row.instrumento} />
        <Badge>{row.tipoBeneficiario}</Badge>
        <Badge>{row.ccaa}</Badge>
      </div>
      <dl className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
        <Fact
          label="Beneficiario"
          value={
            row.beneficiarioId ? (
              <Link href={`/beneficiarios/${row.beneficiarioId}`} className={linkClass}>
                {row.beneficiarioNombre}
              </Link>
            ) : (
              row.beneficiarioNombre
            )
          }
        />
        <Fact label="NIF" value={<span className="font-mono">{row.nif || "—"}</span>} />
        <Fact label="Ayuda equivalente" value={<span className="tabular-nums">{formatEuroExact(row.ayudaEquivalente)}</span>} />
        <Fact label="Organismo" value={row.organismo} />
        <Fact label="Administración" value={row.administracion || "—"} />
        <Fact label="Aplicación presupuestaria" value={row.aplicacion || "—"} />
        <Fact label="Sector estimado" value={row.sector} />
        <Fact
          label="Convocatoria"
          value={
            row.codigoBdns ? (
              <Link href={`/convocatorias/${row.codigoBdns}`} className={linkClass}>
                {row.titulo}
              </Link>
            ) : (
              row.titulo
            )
          }
        />
        <Fact
          label="Fuentes"
          value={
            <span className="flex flex-col gap-1">
              {row.codigoBdns ? (
                <ExternalLink href={bdnsConvocatoriaUrl(row.codigoBdns)}>Ficha oficial de la convocatoria</ExternalLink>
              ) : (
                <span className="font-normal text-muted">Sin código BDNS</span>
              )}
              {bases ? <ExternalLink href={bases}>Bases reguladoras</ExternalLink> : null}
            </span>
          }
        />
      </dl>
      <ContratosPublicos concesionId={row.id} />
      {loaded.convocatoria ? (
        <p className="mt-6 text-sm text-muted">
          Esta convocatoria acumula {formatEuroExact(loaded.convocatoria.convocatoria.importeTotal)} en{" "}
          {loaded.convocatoria.convocatoria.nConcesiones} concesiones del volcado.
        </p>
      ) : null}
    </>
  );
};

export default ConcesionPage;
