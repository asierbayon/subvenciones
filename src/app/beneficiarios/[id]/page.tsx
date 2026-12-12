import type { Metadata } from "next";
import Link from "@/components/result-link";
import { notFound } from "next/navigation";
import { InstrumentBadge } from "@/components/instrument-badge";
import { Badge } from "@/components/ui/badge";
import { DataView, type Column } from "@/components/data-view";
import { ExternalLink } from "@/components/facts";
import { RegistroMercantil } from "@/components/registro-mercantil";
import { PaginationBar } from "@/components/pagination-bar";
import { AlertBanner } from "@/components/alert-banner";
import { AlertCard, AlertDisclosure, AlertFlow } from "@/components/alert-ui";
import { BeneficiaryOverview } from "@/components/beneficiary-overview";
import { EmptyState, SetupNeeded } from "@/components/setup-needed";
import { listVinculosBeneficiario, type VinculoAlert } from "@/lib/alerts";
import { cache } from "react";
import { beneficiaryMetadata, unlistedRecord } from "@/lib/record-metadata";
import { guard } from "@/lib/db";
import { parseRecordId } from "@/lib/record-id";
import { formatDate, formatEuro, formatNumber } from "@/lib/format";
import { parseFilters, type SearchParams } from "@/lib/params";
import { ContratosPublicos } from "@/components/contratos-publicos";
import { BeneficiaryContext } from "@/components/beneficiary-context";
import { BeneficiaryCases } from "@/components/beneficiary-cases";
import { getBeneficiario, getMeta, searchConcesiones, type Concesion } from "@/lib/queries";

type Params = { id: string };

const linkClass =
  "font-medium text-accent underline decoration-accent/30 underline-offset-4 transition-colors hover:text-accent-strong hover:decoration-accent";

const roleLabel = (rol: string) => {
  if (rol === "alcalde") {
    return "Alcaldía";
  }
  if (rol === "concejal") {
    return "Concejal electo";
  }
  if (rol === "consejero_insular") {
    return "Cabildo";
  }
  if (rol === "diputado") {
    return "Diputado autonómico";
  }
  if (rol === "alto_cargo") {
    return "Alto cargo";
  }
  return rol;
};

const VinculoBlock = ({ rows }: { rows: VinculoAlert[] }) => {
  if (rows.length === 0) {
    return null;
  }
  return (
    <section className="mt-10" aria-label="Coincidencias de nombre con cargos públicos">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-xl font-bold tracking-tight text-ink">Coincidencias de nombre con cargos públicos</h2>
        <Link href="/alertas/vinculos" className={`${linkClass} text-sm`}>
          Ver todas las coincidencias
        </Link>
      </div>
      <AlertBanner>
        Puede haber homónimos y las fechas societarias pueden ser desconocidas. La coincidencia no acredita que el cargo interviniera en la concesión.{" "}
        <Link className={linkClass} href="/aviso-legal#rectificaciones">Comunicar un error</Link>
      </AlertBanner>
      <ul className="grid gap-4">
        {rows.map((alert) => (
          <li key={alert.id}>
            <AlertCard
              tone="terra"
              badges={
                <>
                  <Badge tone="terra">{roleLabel(alert.rol)}</Badge>
                  <Badge tone="accent">Coincidencia por nombre</Badge>
                </>
              }
              title={alert.politicoNombre}
              subtitle={
                <p className="text-xs text-muted">
                  {alert.organismo} · {alert.anio}
                </p>
              }
              metric={formatEuro(alert.importeSuma)}
              metricLabel={`${formatNumber(alert.n)} ${alert.n === 1 ? "ayuda" : "ayudas"}`}
              footer={
                <>
                  {alert.fuenteUrl ? (
                    <div className="text-xs">
                      <ExternalLink href={alert.fuenteUrl}>Fuente del cargo</ExternalLink>
                    </div>
                  ) : null}
                  <AlertDisclosure label="Explicación detallada">
                    <p className="text-xs leading-relaxed text-muted">{alert.motivo}</p>
                  </AlertDisclosure>
                </>
              }
            >
              <AlertFlow
                connector="Coincidencia de nombre"
                connectorTone="terra"
                left={{
                  eyebrow: "Cargo público",
                  title: alert.politicoNombre,
                  detail: alert.cuerpo,
                }}
                right={{
                  eyebrow: "En la sociedad",
                  title: alert.adminNombre,
                  detail: alert.adminCargo || "Cargo no informado",
                }}
              />
            </AlertCard>
          </li>
        ))}
      </ul>
    </section>
  );
};

const columns: Column<Concesion>[] = [
  {
    id: "fecha",
    header: "Fecha",
    sortKey: "fecha",
    cell: (row) => <span className="whitespace-nowrap text-muted">{formatDate(row.fecha)}</span>,
  },
  {
    id: "importe",
    header: "Importe",
    sortKey: "importe",
    align: "right",
    cell: (row) => (
      <Link href={`/concesiones/${row.id}`} className={`${linkClass} font-semibold tabular-nums`}>
        {formatEuro(row.importe)}
      </Link>
    ),
  },
  {
    id: "instrumento",
    header: "Instrumento",
    cell: (row) => <InstrumentBadge value={row.instrumento} />,
  },
  {
    id: "organismo",
    header: "Organismo",
    cell: (row) => row.organismo,
  },
  {
    id: "titulo",
    header: "Convocatoria",
    cell: (row) =>
      row.codigoBdns ? (
        <Link href={`/convocatorias/${row.codigoBdns}`} className={linkClass}>
          {row.titulo}
        </Link>
      ) : (
        row.titulo
      ),
  },
];

const loadBeneficiario = cache(getBeneficiario);

export const generateMetadata = async ({ params }: { params: Promise<Params> }): Promise<Metadata> => {
  const { id } = await params;
  const numeric = parseRecordId(id);
  if (numeric === null) {
    return unlistedRecord("Beneficiario");
  }
  const loaded = await guard(() => loadBeneficiario(numeric));
  if (loaded === "missing" || !loaded) {
    return unlistedRecord("Beneficiario");
  }
  return beneficiaryMetadata(loaded.beneficiario);
};

const BeneficiarioPage = async ({
  params,
  searchParams,
}: {
  params: Promise<Params>;
  searchParams: Promise<SearchParams>;
}) => {
  const { id } = await params;
  const numeric = parseRecordId(id);
  if (numeric === null) {
    notFound();
  }
  const { page, sort, dir } = await searchParams;
  const filters = parseFilters({ page, sort, dir });
  const loaded = await guard(async () => {
    const found = await loadBeneficiario(numeric);
    if (!found) {
      return null;
    }
    const grants = await searchConcesiones(filters, { beneficiarioId: numeric });
    const vinculos = await listVinculosBeneficiario(found.beneficiario.nif);
    return { found, grants, vinculos, endDate: (await getMeta()).fechaMax };
  });
  if (loaded === "missing") {
    return <SetupNeeded />;
  }
  if (!loaded) {
    notFound();
  }

  const row = loaded.found.beneficiario;
  const path = `/beneficiarios/${row.id}`;

  return (
    <>
      <BeneficiaryOverview profile={loaded.found} endDate={loaded.endDate} />
      <div className="mt-10 grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:gap-8">
        <BeneficiaryCases id={row.id} />
        <BeneficiaryContext profile={loaded.found} />
      </div>
      <RegistroMercantil beneficiarioId={row.id} nif={row.nif} />
      <VinculoBlock rows={loaded.vinculos} />
      <ContratosPublicos nif={row.nif} />
      <h2 id="concesiones" className="section-title mt-10 border-t-2 border-ink pt-6">
        Todas las concesiones
        <span className="ml-3 inline-block rounded-md bg-accent-soft px-2 py-1 align-middle font-mono text-base leading-none tracking-normal text-accent">
          {formatNumber(loaded.grants.total)}
        </span>
      </h2>
      <div className="mt-4">
        <DataView
          rows={loaded.grants.rows}
          columns={columns}
          path={path}
          anchor="#concesiones"
          filters={filters}
          rowKey={(item) => String(item.id)}
          empty={
            <EmptyState compact title="Sin concesiones registradas">
              El archivo no recoge concesiones para este beneficiario.
            </EmptyState>
          }
          caption="Concesiones del beneficiario"
        />
        <PaginationBar path={path} anchor="#concesiones" filters={{ ...filters, page: loaded.grants.page }} total={loaded.grants.total} pageSize={loaded.grants.pageSize} />
      </div>
    </>
  );
};

export default BeneficiarioPage;
