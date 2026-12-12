import { ArchiveSearch } from "@/components/archive-search";
import Link from "@/components/result-link";
import { EmptyState, PageIntro, SetupNeeded } from "@/components/setup-needed";
import { guard } from "@/lib/db";
import { formatDate, formatEuro } from "@/lib/format";
import { parseFilters, toQuery, type SearchParams } from "@/lib/params";
import { hasSearchTerms, searchBeneficiarios, searchConvocatorias, searchHint } from "@/lib/queries";

export const metadata = {
  title: "Búsqueda de subvenciones",
  robots: { index: false, follow: true },
};

const linkClass =
  "font-medium text-accent underline decoration-accent/30 underline-offset-4 transition-colors hover:text-accent-strong hover:decoration-accent";

const destinations = [
  {
    href: "/explorar/panel",
    title: "Panel de cifras",
    text: "Importes por año, territorio e instrumento.",
  },
  {
    href: "/concesiones",
    title: "Concesiones",
    text: "Registros e importes concedidos.",
  },
  {
    href: "/convocatorias",
    title: "Convocatorias",
    text: "Programas y documentos de cada convocatoria.",
  },
  {
    href: "/beneficiarios",
    title: "Beneficiarios",
    text: "Entidades por NIF y denominación.",
  },
  {
    href: "/organismos",
    title: "Organismos",
    text: "Fichas por administración y órgano.",
  },
  {
    href: "/explorar",
    title: "Índice de exploración",
    text: "Todas las vías para entrar en los datos.",
  },
];

const SearchLanding = ({ query }: { query: string }) => {
  let title = "Ponle nombre al dinero.";
  let detail =
    "Escribe un nombre, un NIF, un organismo o un código BDNS. Usa al menos dos caracteres y evita palabras comunes como «de» o «la».";
  if (query) {
    title = "Necesitamos alguna pista más.";
    detail = `«${query}» no contiene términos de búsqueda. ${searchHint(query)}`;
  }

  return (
    <>
      <PageIntro eyebrow="Búsqueda" title={title}>
        <p className="wrap-anywhere">{detail}</p>
      </PageIntro>
      <ArchiveSearch query={query} />
      <section aria-label="Vías de exploración">
        <h2 className="font-display text-lg font-bold tracking-tight text-ink">O abre el archivo por aquí</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {destinations.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-xl border border-line bg-elev p-4 transition-colors hover:bg-highlight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
            >
              <h3 className="font-display text-lg font-bold text-accent">{item.title}</h3>
              <p className="mt-1 text-sm text-muted">{item.text}</p>
            </Link>
          ))}
        </div>
      </section>
    </>
  );
};

const BuscarPage = async ({ searchParams }: { searchParams: Promise<SearchParams> }) => {
  const filters = parseFilters({ q: (await searchParams).q });
  if (!hasSearchTerms(filters.q)) {
    return <SearchLanding query={filters.q} />;
  }

  const loaded = await guard(async () => {
    const narrowed = { ...filters, page: 1 };
    const [convocatorias, beneficiarios] = await Promise.all([
      searchConvocatorias(narrowed, 8),
      searchBeneficiarios({ ...narrowed, sort: "importe", dir: "desc" }, 8),
    ]);
    return { convocatorias, beneficiarios };
  });
  if (loaded === "missing") {
    return <SetupNeeded section="Búsqueda" />;
  }

  const convocatoriasHref = `/convocatorias${toQuery(filters, { page: 1, sort: "fecha", dir: "desc" })}`;
  const beneficiariosHref = `/beneficiarios${toQuery({ ...filters, sort: "importe", dir: "desc" }, { page: 1 }, "importe")}`;
  const hasCalls = loaded.convocatorias.rows.length > 0;
  const hasBeneficiaries = loaded.beneficiarios.rows.length > 0;
  const search = (
    <>
      <PageIntro eyebrow="Búsqueda" title={`Resultados para «${filters.q}»`}>
        <p>Coincidencias por título, organismo, nombre o NIF. Las tildes corren de nuestra cuenta.</p>
      </PageIntro>
      <ArchiveSearch query={filters.q} />
    </>
  );

  if (!hasCalls && !hasBeneficiaries) {
    return (
      <>
        {search}
        <EmptyState
          title="Sin coincidencias en el archivo"
          action={<Link href="/explorar" className={linkClass}>Explorar el archivo</Link>}
        >
          Prueba con una sola palabra del título o del nombre de la entidad.
          También puedes buscar por NIF o código BDNS.
        </EmptyState>
      </>
    );
  }

  return (
    <>
      {search}
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-line bg-elev p-5 shadow-2xs">
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h2 className="text-xl font-bold">Convocatorias</h2>
            {hasCalls && (
              <Link href={convocatoriasHref} className="text-sm font-medium text-accent hover:text-accent-strong hover:underline underline-offset-4">
                Ver todas
              </Link>
            )}
          </div>
          {hasCalls ? (
            <ul className="divide-y divide-line border-t border-line">
              {loaded.convocatorias.rows.map((row) => (
                <li key={row.id} className="py-4 text-sm transition-colors hover:bg-highlight/50">
                  <Link href={`/convocatorias/${row.codigoBdns}`} className={linkClass}>
                    {row.titulo}
                  </Link>
                  <p className="mt-1 text-xs text-muted">
                    {formatDate(row.fecha)} · {row.organismo}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState compact>Prueba con una palabra del título o con el código BDNS.</EmptyState>
          )}
        </section>

        <section className="rounded-xl border border-line bg-elev p-5 shadow-2xs">
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h2 className="text-xl font-bold">Beneficiarios</h2>
            {hasBeneficiaries && (
              <Link href={beneficiariosHref} className="text-sm font-medium text-accent hover:text-accent-strong hover:underline underline-offset-4">
                Ver todos
              </Link>
            )}
          </div>
          {hasBeneficiaries ? (
            <ul className="divide-y divide-line border-t border-line">
              {loaded.beneficiarios.rows.map((row) => (
                <li key={row.id} className="py-4 text-sm transition-colors hover:bg-highlight/50">
                  <Link href={`/beneficiarios/${row.id}`} className={linkClass}>
                    {row.nombre}
                  </Link>
                  <p className="mt-1 text-xs text-muted">
                    <span className="font-mono">{row.nif}</span> · <span className="tabular-nums">{formatEuro(row.importeTotal)}</span>
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState compact>Prueba con el NIF o parte de la razón social.</EmptyState>
          )}
        </section>
      </div>
    </>
  );
};

export default BuscarPage;
