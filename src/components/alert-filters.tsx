import { resultPage } from "@/lib/page-number";
import Link from "@/components/result-link";
import { ChevronDown, ChevronLeft, ChevronRight, SlidersHorizontal, X } from "lucide-react";
import { AlertTabs } from "@/components/alert-ui";
import { CleanGetForm } from "@/components/clean-get-form";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { alertQuery, type AlertFilters } from "@/lib/alerts";
import { formatNumber } from "@/lib/format";
import { compareCcaa } from "@/lib/utils";

type AlertFilterFormProps = {
  action: string;
  filters: AlertFilters;
  ccaa: string[];
  anios: number[];
  organismos: string[];
  tipos?: { value: string; label: string }[];
  hiddenFields?: Record<string, string>;
  clearHref?: string;
};

export function AlertViews({ action, filters, tipos, label, extra, all = "Todos" }: {
  action: string;
  filters: AlertFilters;
  tipos: { value: string; label: string }[];
  label: string;
  extra?: Record<string, string>;
  all?: string;
}) {
  const options = [{ value: "", label: all }, ...tipos];
  return (
    <AlertTabs label={label} items={options.map(({ value, label }) => {
      const params = new URLSearchParams(alertQuery(filters, { tipo: value, page: 1, pagina: 1 }));
      for (const [key, val] of Object.entries(extra ?? {})) params.set(key, val);
      return {
        label,
        active: filters.tipo === value,
        href: params.size ? `${action}?${params}` : action,
      };
    })} />
  );
}

const pagerButtonClass =
  "inline-flex h-9 items-center gap-1.5 rounded-lg border border-line-strong bg-elev px-3 text-sm font-medium text-ink transition-colors hover:bg-highlight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40";

const pagerDisabledClass =
  "inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-subtle/60 px-3 text-sm font-medium text-muted/60 cursor-not-allowed";

const gridClass = (count: number) => {
  if (count >= 4) {
    return "mt-2 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4";
  }
  if (count === 3) {
    return "mt-2 grid gap-3.5 sm:grid-cols-3";
  }
  return "mt-2 grid gap-3.5 sm:grid-cols-2";
};

export const AlertFilterForm = ({
  action,
  filters,
  ccaa,
  anios,
  organismos,
  tipos,
  hiddenFields,
  clearHref,
}: AlertFilterFormProps) => {
  const territorios = [...ccaa].sort(compareCcaa);
  const showCcaa = territorios.length > 0;
  const showAnios = anios.length > 0;
  const showTipos = Boolean(tipos && tipos.length > 0);
  const fieldCount = (showCcaa ? 1 : 0) + (showAnios ? 1 : 0) + 1 + (showTipos ? 1 : 0);
  const active: { label: string; patch: Partial<AlertFilters> }[] = [];
  if (filters.ccaa) active.push({ label: filters.ccaa, patch: { ccaa: "" } });
  if (filters.anio) active.push({ label: filters.anio, patch: { anio: "" } });
  if (filters.organismo) active.push({ label: filters.organismo, patch: { organismo: "" } });
  if (showTipos && filters.tipo) {
    active.push({
      label: tipos?.find((item) => item.value === filters.tipo)?.label ?? filters.tipo,
      patch: { tipo: "" },
    });
  }
  const removeHref = (patch: Partial<AlertFilters>) => {
    const params = new URLSearchParams(alertQuery(filters, { ...patch, page: 1, pagina: 1 }));
    for (const [key, value] of Object.entries(hiddenFields ?? {})) params.set(key, value);
    return `${action}${params.size ? `?${params}` : ""}`;
  };

  return (
    <CleanGetForm
      action={action}
      className={
        active.length
          ? "mb-4 flex flex-wrap items-center gap-2"
          : "mb-3 flex sm:float-right sm:ml-4 sm:has-[details[open]]:float-none sm:has-[details[open]]:ml-0"
      }
    >
      {Object.entries(hiddenFields ?? {}).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <details className="group open:w-full">
        <summary className="inline-flex min-h-10 cursor-pointer list-none items-center gap-2 rounded-lg border border-ink bg-elev px-3 text-sm font-semibold hover:bg-highlight [&::-webkit-details-marker]:hidden">
          <SlidersHorizontal size={16} aria-hidden="true" />
          Filtrar resultados
          <ChevronDown size={16} aria-hidden="true" className="transition-transform group-open:rotate-180" />
        </summary>
        <fieldset className="mt-2 rounded-xl border border-line bg-elev p-4">
          <legend className="sr-only">Filtros</legend>
          <div className={gridClass(fieldCount)}>
            {showCcaa ? (
              <div className="flex min-w-0 flex-col gap-1.5">
                <label htmlFor="alerta-ccaa" className="text-sm font-medium text-muted">
                  Territorio
                </label>
                <Select id="alerta-ccaa" name="ccaa" defaultValue={filters.ccaa}>
                  <option value="">Cualquier territorio</option>
                  {territorios.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </Select>
              </div>
            ) : null}
            {showAnios ? (
              <div className="flex min-w-0 flex-col gap-1.5">
                <label htmlFor="alerta-anio" className="text-sm font-medium text-muted">
                  Año
                </label>
                <Select id="alerta-anio" name="anio" defaultValue={filters.anio}>
                  <option value="">Cualquier año</option>
                  {anios.map((year) => (
                    <option key={year} value={year}>
                      {year}
                    </option>
                  ))}
                </Select>
              </div>
            ) : null}
            <div className="flex min-w-0 flex-col gap-1.5">
              <label htmlFor="alerta-organismo" className="text-sm font-medium text-muted">
                Organismo
              </label>
              <Input
                id="alerta-organismo"
                name="organismo"
                list="alerta-organismos"
                defaultValue={filters.organismo}
                placeholder="Empieza a escribir el nombre"
                autoComplete="off"
              />
            </div>
            {showTipos && tipos ? (
              <div className="flex min-w-0 flex-col gap-1.5">
                <label htmlFor="alerta-tipo" className="text-sm font-medium text-muted">
                  Tipo
                </label>
                <Select id="alerta-tipo" name="tipo" defaultValue={filters.tipo}>
                  <option value="">Todos los tipos</option>
                  {tipos.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </Select>
              </div>
            ) : null}
          </div>
          {organismos.length > 0 ? (
            <datalist id="alerta-organismos">
              {organismos.map((nombre) => (
                <option key={nombre} value={nombre} />
              ))}
            </datalist>
          ) : null}
          <Button type="submit" className="mt-4">
            Aplicar filtros
          </Button>
        </fieldset>
      </details>
      {active.map(({ label, patch }) => (
        <a
          key={Object.keys(patch)[0]}
          href={removeHref(patch)}
          aria-label={`Quitar filtro ${label}`}
          className="inline-flex min-h-9 items-center gap-2 rounded-lg bg-accent-soft px-3 py-1 text-sm wrap-anywhere text-accent hover:underline"
        >
          {label} <X size={15} className="shrink-0" aria-hidden="true" />
        </a>
      ))}
      {active.length > 0 && (
        <a
          href={clearHref ?? action}
          className="px-2 py-2 text-sm text-muted underline underline-offset-4 hover:text-accent"
        >
          Limpiar filtros
        </a>
      )}
    </CleanGetForm>
  );
};

export const AlertPager = ({
  path,
  filters,
  total,
  pageSize,
  field = "page",
  extraParams,
  anchor = "",
}: {
  path: string;
  filters: AlertFilters;
  total: number;
  pageSize: number;
  field?: "page" | "pagina";
  extraParams?: Record<string, string>;
  anchor?: string;
}) => {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const page = resultPage(filters[field], total, pageSize);
  if (pages === 1 && page === 1) return null;
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);

  const buildHref = (targetPage: number) => {
    const patch = field === "pagina" ? { pagina: targetPage } : { page: targetPage };
    const baseQuery = alertQuery(filters, patch);
    if (!extraParams || Object.keys(extraParams).length === 0) {
      return `${path}${baseQuery}${anchor}`;
    }
    const params = new URLSearchParams(baseQuery.startsWith("?") ? baseQuery.slice(1) : baseQuery);
    for (const [key, value] of Object.entries(extraParams)) {
      params.set(key, value);
    }
    return `${path}?${params.toString()}${anchor}`;
  };

  const previousHref = page > 1 ? buildHref(page - 1) : null;
  const nextHref = page < pages ? buildHref(page + 1) : null;

  return (
    <nav
      aria-label="Paginación de alertas"
      className="mt-6 flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <p className="text-sm text-muted tabular-nums">
        Mostrando {formatNumber(from)}–{formatNumber(to)} de {formatNumber(total)}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        {previousHref ? (
          <Link href={previousHref} className={pagerButtonClass}>
            <ChevronLeft aria-hidden="true" size={15} />
            Anterior
          </Link>
        ) : (
          <span className={pagerDisabledClass} aria-disabled="true">
            <ChevronLeft aria-hidden="true" size={15} />
            Anterior
          </span>
        )}
        <span className="px-2.5 text-sm font-medium text-muted tabular-nums">
          {formatNumber(page)} / {formatNumber(pages)}
        </span>
        {nextHref ? (
          <Link href={nextHref} className={pagerButtonClass}>
            Siguiente
            <ChevronRight aria-hidden="true" size={15} />
          </Link>
        ) : (
          <span className={pagerDisabledClass} aria-disabled="true">
            Siguiente
            <ChevronRight aria-hidden="true" size={15} />
          </span>
        )}
      </div>
    </nav>
  );
};
