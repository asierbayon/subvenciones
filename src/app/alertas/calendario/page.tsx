import Link from "next/link";
import { IndicatorUnavailable } from "@/components/alert-banner";
import { AlertFilterForm, AlertPager } from "@/components/alert-filters";
import { AlertResultsBar } from "@/components/alert-ui";
import { EmptyState, SetupNeeded } from "@/components/setup-needed";
import { alertQuery, listCalendario, parseAlertFilters, type AlertSearch } from "@/lib/alerts";
import { DatabaseMissingError, guard } from "@/lib/db";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Comparison } from "./comparison";
import { listingMetadata } from "@/lib/seo";

export const generateMetadata = ({ searchParams }: { searchParams: Promise<AlertSearch> }) =>
  listingMetadata(
    path,
    "Calendario de concesión de subvenciones",
    "Compara cuántas ayudas se conceden antes de elecciones, tras un cambio de Gobierno o en diciembre y cómo cambian los beneficiarios de un año a otro.",
    searchParams,
  );

const path = "/alertas/calendario";
const views = [
  {
    tipo: "elecciones",
    label: "Antes de elecciones",
    title: "¿Dónde aumentaron las ayudas antes de votar?",
    intro: "Estos organismos concedieron al menos el doble de ayudas en los 45 días previos a las elecciones que en los 45 días anteriores.",
    note: "La coincidencia de fechas no demuestra una intención electoral.",
  },
  {
    tipo: "gobierno",
    label: "Cambio de gobierno",
    title: "¿Dónde aumentaron las ayudas al cambiar el Gobierno?",
    intro: "En los 45 días desde el cambio de Gobierno de España, estos organismos concedieron al menos el doble de ayudas que en los 45 días anteriores.",
    note: "El organismo pudo tramitar las ayudas antes del cambio de Gobierno.",
  },
  {
    tipo: "diciembre",
    label: "En diciembre",
    title: "¿Dónde se concentran las ayudas en diciembre?",
    intro: "En diciembre, el número de ayudas al menos triplicó la media mensual de enero a noviembre del mismo año. Solo contamos los meses con ayudas.",
    note: "El cierre del presupuesto puede concentrar las concesiones al final del año.",
  },
  {
    tipo: "reemplazo",
    label: "Quién repite",
    title: "¿Dónde cambian los beneficiarios de un año a otro?",
    intro: "Contamos una sola vez a cada beneficiario de un organismo en dos años consecutivos. Menos del 30 % recibió ayudas en ambos años.",
    note: "Si cambian los programas o los requisitos, también puede cambiar quién recibe las ayudas.",
  },
];

const CalendarioPage = async ({ searchParams }: { searchParams: Promise<AlertSearch> }) => {
  const parsed = parseAlertFilters(await searchParams);
  if (!/^\d{4}$/.test(parsed.anio)) parsed.anio = "";
  const tipo = views.some((view) => view.tipo === parsed.tipo) ? parsed.tipo : "";
  const loaded = await guard(async () => {
    try {
      return await listCalendario({ ...parsed, tipo });
    } catch (error) {
      if (error instanceof DatabaseMissingError) {
        throw error;
      }
      const message = error instanceof Error ? error.message : "";
      if (message.includes("no such table")) {
        return null;
      }
      throw error;
    }
  });
  if (loaded === "missing") {
    return <SetupNeeded />;
  }
  if (!loaded) {
    return (
      <IndicatorUnavailable id="calendario">
        <p>
          Ejecuta <code>python3 pipeline/alerts.py calendario</code>.
        </p>
      </IndicatorUnavailable>
    );
  }

  const view = views.find((item) => item.tipo === loaded.tipo) ?? views[0];
  const filters = { ...parsed, tipo: view.tipo };
  const beneficiaries = view.tipo === "reemplazo";
  const years = loaded.anios;
  return (
    <>
      <nav aria-label="Comparaciones de calendario" className="mb-5 grid grid-cols-2 gap-1.5 rounded-xl bg-subtle p-1.5 lg:grid-cols-4">
        {views.map((item) => (
          <Link
            key={item.tipo}
            href={path + alertQuery(filters, { tipo: item.tipo, page: 1 })}
            aria-current={view === item ? "page" : undefined}
            className={cn(
              "flex min-h-11 flex-col items-center justify-center gap-x-2 rounded-lg px-2 py-2 text-center text-sm font-bold sm:flex-row",
              view === item ? "bg-ink text-paper" : "hover:bg-elev",
            )}
          >
            {item.label}
            <span className="text-xs font-medium tabular-nums">{formatNumber(loaded.counts.get(item.tipo) ?? 0)}</span>
          </Link>
        ))}
      </nav>
      <header className="mb-5">
        <h1 className="section-title text-balance">{view.title}</h1>
        <p className="mt-2 max-w-4xl leading-relaxed text-pretty sm:text-lg">{view.intro}</p>
        <div className="mt-2 flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm leading-relaxed text-muted">
          <p>{view.note}</p>
          <details className="open:w-full">
            <summary className="w-fit cursor-pointer font-semibold text-accent hover:underline">Qué casos se incluyen</summary>
            <p className="mt-2 max-w-4xl">
              Contamos subvenciones de importe positivo.{" "}
              {beneficiaries
                ? "Exigimos al menos 15 beneficiarios identificados cada año. Cada uno cuenta una sola vez, aunque reciba varias ayudas. El filtro de año se refiere al segundo año."
                : view.tipo === "diciembre"
                  ? "Diciembre debe registrar al menos ocho ayudas y debe haber algún otro mes con ayudas ese año."
                  : "El segundo periodo debe sumar al menos ocho ayudas y duplicar la cifra del primero. Si en el primero no hubo ninguna, exigimos al menos doce en el segundo."}
              {years.length > 0 && ` Hay resultados para ${years.join(", ")}.`}
            </p>
          </details>
        </div>
      </header>
      <AlertFilterForm
        key={view.tipo}
        action={path}
        filters={filters}
        ccaa={loaded.ccaa}
        anios={filters.anio && !years.includes(Number(filters.anio)) ? [...years, Number(filters.anio)] : years}
        organismos={loaded.organismos}
        hiddenFields={{ tipo: view.tipo }}
        clearHref={`${path}?tipo=${view.tipo}`}
      />
      <AlertResultsBar
        total={loaded.total}
        shown={loaded.rows.length}
        page={filters.page}
        pageSize={loaded.pageSize}
        singular="comparación"
        plural="comparaciones"
        extra={loaded.total > 1 && (
          <span className="hidden sm:inline">
            {beneficiaries ? "De más a menos beneficiarios en el segundo año" : "De más a menos ayudas en el segundo periodo"}
          </span>
        )}
      />
      {loaded.rows.length === 0 ? (
        <EmptyState title="Sin comparaciones">
          Prueba con otro año, territorio u organismo.
        </EmptyState>
      ) : (
        <ol className="grid gap-4">
          {loaded.rows.map((row) => (
            <li key={row.id}>
              <Comparison row={row} />
            </li>
          ))}
        </ol>
      )}
      <AlertPager path={path} filters={filters} total={loaded.total} pageSize={loaded.pageSize} />
    </>
  );
};

export default CalendarioPage;
