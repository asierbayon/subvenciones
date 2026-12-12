import Link from "@/components/result-link";
import { InstrumentBadge } from "@/components/instrument-badge";
import { DataView, type Column } from "@/components/data-view";
import { FilterForm } from "@/components/filter-form";
import { PaginationBar } from "@/components/pagination-bar";
import { PageIntro, SetupNeeded } from "@/components/setup-needed";
import { guard } from "@/lib/db";
import { formatDate, formatEuro, formatNumber } from "@/lib/format";
import { parseFilters, type SearchParams } from "@/lib/params";
import { listingMetadata } from "@/lib/seo";
import { ContratosPublicos } from "@/components/contratos-publicos";
import { getFacets, searchHint, searchConcesiones, type Concesion } from "@/lib/queries";

export function generateMetadata({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return listingMetadata(
    "/concesiones",
    "Subvenciones y ayudas concedidas en España",
    "Consulta qué organismo concedió cada ayuda, a qué entidad, en qué fecha y por qué importe. Filtra por territorio, sector o tipo de ayuda.",
    searchParams,
  );
}

const linkClass =
  "font-medium text-accent underline decoration-accent/30 underline-offset-4 transition-colors hover:text-accent-strong hover:decoration-accent";

const columns: Column<Concesion>[] = [
  {
    id: "beneficiario",
    header: "Beneficiario",
    sortKey: "beneficiario",
    cell: (row) =>
      row.beneficiarioId ? (
        <Link href={`/beneficiarios/${row.beneficiarioId}`} className={linkClass}>
          {row.beneficiarioNombre}
        </Link>
      ) : (
        row.beneficiarioNombre
      ),
  },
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
      <Link href={`/concesiones/${row.id}`} className={`${linkClass} font-semibold tabular-nums whitespace-nowrap`}>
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
    sortKey: "organismo",
    cell: (row) => row.organismo,
  },
  {
    id: "titulo",
    header: "Convocatoria",
    sortKey: "titulo",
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

const ConcesionesPage = async ({ searchParams }: { searchParams: Promise<SearchParams> }) => {
  const filters = parseFilters(await searchParams, "fecha");
  const loaded = await guard(async () => {
    const [facets, page] = await Promise.all([getFacets(), searchConcesiones(filters)]);
    return { facets, page };
  });
  if (loaded === "missing") {
    return <SetupNeeded section="Concesiones" />;
  }

  return (
    <>
      <PageIntro eyebrow="Concesiones" title="¿A quién, cuánto y cuándo?">
        <p>
          {formatNumber(loaded.page.total)} concesiones a personas jurídicas. Abre un importe para ver el detalle de la concesión. Que se conceda una ayuda no acredita que se haya pagado.
        </p>
      </PageIntro>
      <FilterForm
        action="/concesiones"
        filters={filters}
        facets={loaded.facets}
        showTipo
        showInstrumento
        importeHint="Importe"
      />
      {filters.organismo ? <ContratosPublicos organismo={filters.organismo} /> : null}
      <DataView
        rows={loaded.page.rows}
        columns={columns}
        path="/concesiones"
        filters={filters}
        empty={searchHint(filters.q)}
        rowKey={(row) => String(row.id)}
        caption="Concesiones de ayudas"
      />
      <PaginationBar path="/concesiones" filters={{ ...filters, page: loaded.page.page }} total={loaded.page.total} pageSize={loaded.page.pageSize} />
    </>
  );
};

export default ConcesionesPage;
