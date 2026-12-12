import Link from "next/link";
import { IndicatorUnavailable } from "@/components/alert-banner";
import { AlertFilterForm, AlertPager } from "@/components/alert-filters";
import { AlertResultsBar, AlertTabs, alertLinkClass } from "@/components/alert-ui";
import { EmptyState, SetupNeeded } from "@/components/setup-needed";
import { alertQuery, listDirecta, parseAlertFilters, type AlertSearch } from "@/lib/alerts";
import { DatabaseMissingError, guard } from "@/lib/db";
import { formatNumber } from "@/lib/format";
import { indicatorGrantHref } from "@/lib/indicators";
import { listingMetadata } from "@/lib/seo";

export const generateMetadata = ({ searchParams }: { searchParams: Promise<AlertSearch> }) =>
  listingMetadata(
    path,
    "Concesión directa y ayudas nominativas",
    "Consulta qué organismos mencionan la concesión directa o las ayudas nominativas en los títulos de sus convocatorias. Revisa las bases de cada ejemplo.",
    searchParams,
  );

const path = "/alertas/directa";
const percent = new Intl.NumberFormat("es-ES", { style: "percent", maximumFractionDigits: 1 });

function ExampleTitle({ title, nominativa }: { title: string; nominativa: boolean }) {
  const term = nominativa ? /(?:no )?nominativ[ao]s?/i : /(?:concesi[oó]n|concessi[oó]) directa/i;
  const match = term.exec(title);
  if (!match) return title;
  const before = title.slice(0, match.index);
  const after = title.slice(match.index + match[0].length);
  return (
    <>
      {before.length > 64 ? `…${before.slice(-64).replace(/^\S*\s/, "")}` : before}
      <mark className="bg-terra-soft font-bold text-ink">{match[0]}</mark>
      {after.length > 95 ? `${after.slice(0, 95).replace(/\s\S*$/, "")}…` : after}
    </>
  );
}

const DirectaPage = async ({ searchParams }: { searchParams: Promise<AlertSearch> }) => {
  const parsed = { ...parseAlertFilters(await searchParams), anio: "" };
  const loaded = await guard(async () => {
    try {
      return await listDirecta(parsed);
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
      <IndicatorUnavailable id="directa">
        <p>
          Ejecuta <code>python3 pipeline/alerts.py directa</code>.
        </p>
      </IndicatorUnavailable>
    );
  }

  const filters = { ...parsed, tipo: loaded.tipo };
  const nominativa = loaded.tipo === "nominativa";
  const term = nominativa ? "nominativa" : "concesión directa";
  return (
    <>
      <header className="mb-4">
        <h1 className="section-title text-balance">¿Qué organismos mencionan «{term}»?</h1>
        <p className="mt-2 max-w-4xl leading-relaxed text-pretty sm:text-lg">
          {nominativa
            ? "En una ayuda nominativa, el presupuesto ya identifica al beneficiario."
            : "En una concesión directa, el organismo otorga la ayuda sin clasificar las solicitudes por puntuación."}
          {" "}Aquí contamos las ayudas que mencionan «{term}» en el título de su convocatoria.
        </p>
        <p className="mt-2 max-w-4xl text-sm leading-relaxed text-muted">
          {nominativa
            ? "También aparecen títulos como «ayudas no nominativas». Lee la convocatoria para comprobar a quién iba dirigida."
            : "El título por sí solo no confirma el procedimiento. Abre una convocatoria para consultar sus bases."}
        </p>
      </header>
      <AlertTabs
        label="Expresión en el título de la convocatoria"
        items={([["directa", "Concesión directa"], ["nominativa", "Nominativa"]] as const).map(([tipo, label]) => ({
          label: `${label} · ${formatNumber(loaded.counts[tipo])}`,
          href: path + alertQuery(filters, { tipo, page: 1 }),
          active: tipo === loaded.tipo,
        }))}
      />
      <details className="mb-4 text-sm leading-relaxed">
        <summary className="w-fit cursor-pointer font-semibold text-accent hover:underline">Cómo se cuentan las ayudas</summary>
        <div className="mt-2 max-w-4xl space-y-2 text-muted">
          <p>Si una convocatoria menciona el término y da lugar a 20 ayudas, las 20 cuentan. Un mismo título puede aparecer en ambas listas.</p>
          <p>Incluimos organismos con al menos 20 subvenciones en el conjunto de datos. El porcentaje compara las ayudas que coinciden con el total de subvenciones de ese organismo en todos los años disponibles.</p>
          <p>Buscamos «concesión directa» o «concessió directa» y, por separado, palabras que contengan «nominativ». Las ayudas cuyo título omite el término quedan fuera del recuento de coincidencias.</p>
          <a className={alertLinkClass} href="https://www.boe.es/buscar/act.php?id=BOE-A-2003-20977#a22">
            Artículo 22 de la Ley General de Subvenciones
          </a>
        </div>
      </details>
      <AlertFilterForm
        key={loaded.tipo}
        action={path}
        filters={filters}
        ccaa={loaded.ccaa}
        anios={[]}
        organismos={loaded.organismos}
        hiddenFields={{ tipo: loaded.tipo }}
        clearHref={`${path}?tipo=${loaded.tipo}`}
      />
      <AlertResultsBar
        total={loaded.total}
        shown={loaded.rows.length}
        page={filters.page}
        pageSize={loaded.pageSize}
        singular="organismo"
        plural="organismos"
        extra={loaded.total > 1 && "De más a menos ayudas con la expresión en el título"}
      />
      {loaded.rows.length === 0 ? (
        <EmptyState title="Ningún organismo coincide">
          Prueba con el otro término o cambia de territorio.
        </EmptyState>
      ) : (
        <ol className="divide-y divide-line rounded-xl border border-line bg-elev">
          {loaded.rows.map((row) => {
            const share = row.matches / row.n;
            const label = share < 0.001 ? "Menos del 0,1 %" : share < 1 && share >= 0.9995 ? "Más del 99,9 %" : percent.format(share);
            return (
              <li key={row.id} className="grid items-start gap-4 p-4 sm:p-5 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-x-10 lg:gap-y-2">
                <div>
                  <h2 className="text-lg leading-tight font-bold">{row.organismo}</h2>
                  <p className="mt-1 text-sm text-muted">{row.ccaa}</p>
                </div>
                <div className="lg:col-start-2 lg:row-span-2">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-2 tabular-nums">
                    <p><strong className="text-xl">{formatNumber(row.matches)}</strong> de {formatNumber(row.n)} ayudas</p>
                    <strong className="text-accent">{label}</strong>
                  </div>
                  <div className="mt-1.5 mb-2 h-2 rounded-sm bg-subtle" aria-hidden="true">
                    <div className="h-full rounded-sm bg-accent" style={{ width: `${share * 100}%` }} />
                  </div>
                  <Link prefetch={false} href={indicatorGrantHref(row)} className={`text-sm ${alertLinkClass}`}>
                    Ver todas las ayudas del organismo
                  </Link>
                </div>
                {row.example && (
                  <p className="text-sm leading-relaxed wrap-anywhere text-muted">
                    Por ejemplo,{" "}
                    <Link prefetch={false} href={`/convocatorias/${encodeURIComponent(row.example.code)}`} className={alertLinkClass}>
                      convocatoria {row.example.code}
                    </Link>
                    {" · "}<ExampleTitle title={row.example.title} nominativa={nominativa} />
                  </p>
                )}
              </li>
            );
          })}
        </ol>
      )}
      <AlertPager path={path} filters={filters} total={loaded.total} pageSize={loaded.pageSize} />
    </>
  );
};

export default DirectaPage;
