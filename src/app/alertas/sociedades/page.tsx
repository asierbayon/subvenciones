import Link from "@/components/result-link";
import { IndicatorUnavailable } from "@/components/alert-banner";
import { AlertFilterForm, AlertPager } from "@/components/alert-filters";
import { AlertResultsBar, alertLinkClass } from "@/components/alert-ui";
import { SocietyResult } from "./result";
import { EmptyState, SetupNeeded } from "@/components/setup-needed";
import { resultPage } from "@/lib/page-number";
import { ProjectToggle, SocietyIntro, societyHref } from "./intro";
import { DatabaseMissingError, guard } from "@/lib/db";
import {
  listSociedades,
  parseAlertFilters,
  SOCIEDAD_REGLAS,
  type AlertSearch,
} from "@/lib/registro";
import { listingMetadata } from "@/lib/seo";

export const generateMetadata = ({ searchParams }: { searchParams: Promise<AlertSearch> }) =>
  listingMetadata(
    "/alertas/sociedades",
    "Subvenciones, antigüedad y capital de las empresas",
    "Compara los importes y las fechas de las ayudas con el capital social y las fechas de constitución y cierre que publica el Registro Mercantil.",
    searchParams,
  );

const SociedadesPage = async ({ searchParams }: { searchParams: Promise<AlertSearch> }) => {
  const raw = await searchParams;
  const filters = parseAlertFilters(raw);
  if (!SOCIEDAD_REGLAS.some(item => item.value === filters.tipo)) filters.tipo = "";
  const vehiculos = raw.vehiculos;
  const includeVehicles = vehiculos === "1" || (Array.isArray(vehiculos) && vehiculos[0] === "1");
  const loaded = await guard(async () => {
    try {
      return await listSociedades(filters, includeVehicles);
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
      <IndicatorUnavailable id="sociedades">
        <p>
          El índice de concesiones está, pero todavía no se ha cruzado con el BORME. En la raíz del proyecto:{" "}
          <code>python3 pipeline/borme.py run</code>. El paso es opcional: el índice base se construye sin él.
        </p>
      </IndicatorUnavailable>
    );
  }

  filters.page = resultPage(filters.page, loaded.total, loaded.pageSize);
  const clearHref = societyHref({ ...filters, organismo: "", ccaa: "", anio: "" }, includeVehicles);

  return (
    <>
      <SocietyIntro filters={filters} includeVehicles={includeVehicles} counts={loaded.counts} />
      <div id="resultados">
        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2 [&>form:has(details[open])]:w-full">
          <ProjectToggle filters={filters} includeVehicles={includeVehicles} vehicles={loaded.vehicles} />
          <AlertFilterForm
            key={filters.tipo}
            action="/alertas/sociedades"
            filters={filters}
            ccaa={loaded.ccaa}
            anios={loaded.anios}
            organismos={loaded.organismos}
            hiddenFields={includeVehicles ? { vehiculos: "1", tipo: filters.tipo } : { tipo: filters.tipo }}
            clearHref={clearHref}
          />
        </div>
        <AlertResultsBar
          extra={loaded.total > 1 && "Por importe total del grupo"}
          singular="comparación"
          plural="comparaciones"
          total={loaded.total}
          shown={loaded.alerts.length}
          page={filters.page}
          pageSize={loaded.pageSize}
        />
        {loaded.alerts.length === 0 ? (
          <EmptyState title="Sin sociedades que coincidan"
            action={<Link className={alertLinkClass} href="/alertas/sociedades">Ver todas las comparaciones</Link>}>
            Prueba con otro año o cambia el criterio de comparación.
          </EmptyState>
        ) : (
          <ol className="grid gap-4">
            {loaded.alerts.map(alert => (
              <li key={alert.id} className="min-w-0">
                <SocietyResult alert={alert} />
              </li>
            ))}
          </ol>
        )}
        <AlertPager
          anchor="#resultados"
          path="/alertas/sociedades"
          filters={filters}
          total={loaded.total}
          pageSize={loaded.pageSize}
          extraParams={includeVehicles ? { vehiculos: "1" } : undefined}
        />
      </div>
    </>
  );
};

export default SociedadesPage;
