import { ChevronDown, SlidersHorizontal } from "lucide-react";
import { CleanGetForm } from "@/components/clean-get-form";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { rangeError, toQuery, type Filters } from "@/lib/params";
import type { Facets } from "@/lib/queries";
import { formatInstrumentLabel } from "@/lib/instrument-label";
import { compareCcaa } from "@/lib/utils";

type FilterFormProps = {
  action: string;
  filters: Filters;
  facets: Facets;
  showQuery?: boolean;
  showCcaa?: boolean;
  showSector?: boolean;
  showTipo?: boolean;
  showInstrumento?: boolean;
  showOrganismo?: boolean;
  showFechas?: boolean;
  showImporte?: boolean;
  showMrr?: boolean;
  importeHint?: string;
  extraHidden?: Record<string, string>;
  defaultSort?: string;
};

const Field = ({ id, label, children }: { id: string; label: string; children: React.ReactNode }) => (
  <div className="flex min-w-0 flex-col gap-1.5">
    <label htmlFor={id} className="text-sm font-semibold text-ink">
      {label}
    </label>
    {children}
  </div>
);

export const FilterForm = ({
  action,
  filters,
  facets,
  showQuery = true,
  showCcaa = true,
  showSector = true,
  showTipo = false,
  showInstrumento = false,
  showOrganismo = true,
  showFechas = true,
  showImporte = true,
  showMrr = false,
  importeHint = "Importe",
  extraHidden,
  defaultSort = "fecha",
}: FilterFormProps) => {
  const territorios = [...facets.ccaa].sort(compareCcaa);
  const error = showFechas || showImporte ? rangeError(filters) : null;
  const keepsSort = filters.sort !== defaultSort;
  const keepsAscending = filters.dir === "asc";
  const active: { label: string; title?: string; patch: Partial<Filters> }[] = [];
  if (showQuery && filters.q) active.push({label:`Texto: ${filters.q}`,patch:{q:""}});
  if (showCcaa && filters.ccaa) active.push({label:`Territorio: ${filters.ccaa}`,patch:{ccaa:""}});
  if (showSector && filters.sector) active.push({label:`Sector: ${filters.sector}`,patch:{sector:""}});
  if (showTipo && filters.tipo) active.push({label:`Tipo: ${filters.tipo}`,patch:{tipo:""}});
  if (showInstrumento && filters.instrumento) {
    const facet = facets.instrumentos.find((item) => item.slug === filters.instrumento);
    const instrument = formatInstrumentLabel(facet?.label || filters.instrumento);
    active.push({
      label: `Instrumento: ${instrument.short}`,
      title: instrument.official,
      patch: { instrumento: "" },
    });
  }
  if (showOrganismo && filters.organismo) active.push({label:`Organismo: ${filters.organismo}`,patch:{organismo:""}});
  if (showOrganismo && filters.organismoExacto) active.push({label:`Denominación exacta: ${filters.organismoExacto}`,patch:{organismoExacto:""}});
  if (showOrganismo && filters.organismoNormalizado) active.push({
    label: `Organismo del indicador: ${filters.organismoNormalizado}`,
    patch: { organismoNormalizado: "" },
  });
  if (showInstrumento && filters.muestraEstadistica) active.push({
    label: "Sin NIF que empiecen por P, Q, S, R o G",
    patch: { muestraEstadistica: false },
  });
  if (showFechas && filters.desde) active.push({label:`Desde: ${filters.desde}`,patch:{desde:""}});
  if (showFechas && filters.hasta) active.push({label:`Hasta: ${filters.hasta}`,patch:{hasta:""}});
  if (showImporte && filters.importeMin) active.push({label:`Mínimo: ${filters.importeMin}`,patch:{importeMin:""}});
  if (showImporte && filters.importeMax) active.push({label:`Máximo: ${filters.importeMax}`,patch:{importeMax:""}});
  if (showMrr && filters.mrr) active.push({label:"MRR",patch:{mrr:false}});

  return (
    <CleanGetForm action={action} className="mb-6" omitValues={{ sort: defaultSort, dir: "desc" }}>
      {keepsSort ? <input type="hidden" name="sort" value={filters.sort} /> : null}
      {keepsAscending ? <input type="hidden" name="dir" value={filters.dir} /> : null}
      {filters.organismoExacto ? <input type="hidden" name="organismoExacto" value={filters.organismoExacto} /> : null}
      {showOrganismo && filters.organismoNormalizado ? (
        <input type="hidden" name="organismoNormalizado" value={filters.organismoNormalizado} />
      ) : null}
      {showInstrumento && filters.muestraEstadistica && <input type="hidden" name="muestraEstadistica" value="1" />}
      {Object.entries(extraHidden ?? {}).map(([key, value]) => (
        <input key={key} type="hidden" name={key} value={value} />
      ))}
      {active.length ? <div className="mb-2 flex flex-wrap gap-2" aria-label="Filtros activos">{active.map((item) => <a key={item.label} href={`${action}${toQuery(filters,{...item.patch,page:1},defaultSort)}`} title={item.title ?? item.label} className="inline-flex max-w-full min-w-0 items-center gap-1 rounded-full border border-line bg-subtle px-2 py-0.5 text-xs leading-4 font-medium whitespace-nowrap text-ink" aria-label={`Quitar filtro ${item.label}`}><span className="min-w-0 truncate">{item.label}</span><span aria-hidden="true">×</span></a>)}</div> : null}
      {error && <p role="alert" className="mb-3 text-sm font-semibold text-terra">{error}</p>}
      <details open={error ? true : undefined} className="group rounded-lg border border-ink bg-elev">
        <summary className="flex cursor-pointer list-none items-center gap-3 px-5 py-4 text-[15px] font-bold hover:text-accent [&::-webkit-details-marker]:hidden">
          <SlidersHorizontal aria-hidden="true" size={18} className="text-accent" />
          Filtros{active.length ? ` (${active.length})` : ""}
          <ChevronDown aria-hidden="true" size={18} className="ml-auto transition-transform group-open:rotate-180" />
        </summary>
      <fieldset className="min-w-0 border-t border-line p-4 sm:p-5">
        <legend className="sr-only">Filtros</legend>
        <div className="mt-2 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {showQuery ? (
            <Field id="q-filtro" label="Texto">
              <Input id="q-filtro" name="q" defaultValue={filters.q} placeholder="Título, organismo o NIF" />
            </Field>
          ) : null}
          {showCcaa ? (
            <Field id="ccaa" label="Territorio">
              <Select id="ccaa" name="ccaa" defaultValue={filters.ccaa}>
                <option value="">Cualquier territorio</option>
                {territorios.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </Select>
            </Field>
          ) : null}
          {showSector ? (
            <Field id="sector" label="Sector estimado">
              <Select id="sector" name="sector" defaultValue={filters.sector}>
                <option value="">Cualquier sector</option>
                {facets.sectores.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </Select>
            </Field>
          ) : null}
          {showTipo ? (
            <Field id="tipo" label="Tipo de beneficiario">
              <Select id="tipo" name="tipo" defaultValue={filters.tipo}>
                <option value="">Cualquier tipo</option>
                {facets.tipos.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </Select>
            </Field>
          ) : null}
          {showInstrumento ? (
            <Field id="instrumento" label="Instrumento">
              <Select id="instrumento" name="instrumento" defaultValue={filters.instrumento}>
                <option value="">Cualquier instrumento</option>
                {facets.instrumentos.map((item) => {
                  const instrument = formatInstrumentLabel(item.label);
                  return (
                    <option key={item.slug} value={item.slug} title={instrument.official}>
                      {instrument.short}
                    </option>
                  );
                })}
              </Select>
            </Field>
          ) : null}
          {showOrganismo ? (
            <Field id="organismo" label="Organismo">
              <Input
                id="organismo"
                name="organismo"
                list="organismos"
                defaultValue={filters.organismo}
                placeholder="Empieza a escribir el nombre"
                autoComplete="off"
              />
            </Field>
          ) : null}
          {showFechas ? (
            <Field id="desde" label="Desde">
              <Input id="desde" name="desde" type="date" defaultValue={filters.desde} />
            </Field>
          ) : null}
          {showFechas ? (
            <Field id="hasta" label="Hasta">
              <Input id="hasta" name="hasta" type="date" defaultValue={filters.hasta} />
            </Field>
          ) : null}
          {showImporte ? (
            <Field id="min" label={`${importeHint} mínimo (€)`}>
              <Input id="min" name="min" inputMode="decimal" defaultValue={filters.importeMin} placeholder="0" />
            </Field>
          ) : null}
          {showImporte ? (
            <Field id="max" label={`${importeHint} máximo (€)`}>
              <Input id="max" name="max" inputMode="decimal" defaultValue={filters.importeMax} placeholder="Sin tope" />
            </Field>
          ) : null}
        </div>
        <datalist id="organismos">
          {facets.organismos.map((nombre) => (
            <option key={nombre} value={nombre} />
          ))}
        </datalist>
        <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-line pt-4">
          {showMrr ? (
            <label className="mr-2 inline-flex cursor-pointer items-center gap-2 text-sm text-ink" htmlFor="mrr">
              <input
                id="mrr"
                name="mrr"
                value="1"
                type="checkbox"
                defaultChecked={filters.mrr}
                className="size-4 rounded border-line-strong accent-accent"
              />
              Solo convocatorias MRR
            </label>
          ) : null}
          <Button type="submit">Aplicar filtros</Button>
          <a
            href={action}
            className="inline-flex h-9 items-center rounded-lg px-3 text-sm font-medium text-muted transition-colors hover:bg-highlight hover:text-ink"
          >
            Limpiar
          </a>
        </div>
      </fieldset>
      </details>
    </CleanGetForm>
  );
};
