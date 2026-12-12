import { ArrowDown, ArrowUp } from "lucide-react";
import Link from "@/components/result-link";
import { EmptyState } from "@/components/setup-needed";
import { toQuery, type Filters } from "@/lib/params";
import { cn } from "@/lib/utils";

export type Column<T> = {
  id: string;
  header: string;
  sortKey?: string;
  align?: "left" | "right";
  cell: (row: T) => React.ReactNode;
};

type DataViewProps<T> = {
  rows: T[];
  columns: Column<T>[];
  path: string;
  filters: Filters;
  rowKey: (row: T) => string;
  caption: string;
  empty?: string | React.ReactElement;
  defaultSort?: string;
  anchor?: string;
};

export const DataView = <T,>({
  rows,
  columns,
  path,
  filters,
  rowKey,
  caption,
  empty,
  defaultSort = "fecha",
  anchor = "",
}: DataViewProps<T>) => {
  if (rows.length === 0) {
    if (empty && typeof empty !== "string") return empty;

    const filtered = toQuery(filters, { page: 1, sort: defaultSort, dir: "desc", vista: "subvencion" }, defaultSort);
    return filtered ? (
      <EmptyState action={<a href={path} className="section-link text-accent">Limpiar filtros</a>}>
        {empty ?? "Prueba a quitar algún filtro o a buscar con menos palabras."}
      </EmptyState>
    ) : (
      <EmptyState title="Sin registros" action={<Link href="/fuentes" className="section-link text-accent">Ver fuentes</Link>}>
        El archivo aún no contiene datos para esta lista.
      </EmptyState>
    );
  }

  const sortLink = (column: Column<T>) => {
    if (!column.sortKey) return column.header;
    const active = column.sortKey === filters.sort;
    const dir = active && filters.dir === "asc" ? "desc" : "asc";
    const Arrow = filters.dir === "asc" ? ArrowUp : ArrowDown;
    return (
      <Link
        href={`${path}${toQuery(filters, { sort: column.sortKey, dir, page: 1 }, defaultSort)}${anchor}`}
        className={cn(
          "inline-flex items-center gap-1.5 transition-colors hover:underline hover:underline-offset-4 md:uppercase",
          "max-md:min-h-10 max-md:rounded-lg max-md:border max-md:border-line max-md:px-3",
          active && "max-md:bg-ink max-md:text-paper",
        )}
      >
        {column.header}
        {active && <Arrow size={14} aria-hidden="true" />}
        <span className="sr-only">
          {active && `, orden actual ${filters.dir === "asc" ? "ascendente" : "descendente"}`}
          {`, ordenar ${dir === "asc" ? "de menor a mayor" : "de mayor a menor"}`}
        </span>
      </Link>
    );
  };

  return (
    <>
      <div className="hidden overflow-x-auto rounded-lg border border-ink bg-elev md:block">
        <table className="w-full border-collapse text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="bg-ink">
              {columns.map((column) => {
                const active = column.sortKey === filters.sort;
                const align = column.align === "right" ? "text-right" : "text-left";
                return (
                  <th
                    key={column.id}
                    scope="col"
                    aria-sort={active ? (filters.dir === "asc" ? "ascending" : "descending") : undefined}
                    className={cn(
                      "px-4 py-3.5 text-[11px] font-bold tracking-wider uppercase",
                      active ? "text-[#ff996c]" : "text-paper",
                      align,
                    )}
                  >
                    {sortLink(column)}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((row) => (
              <tr key={rowKey(row)} className="align-top transition-colors hover:bg-highlight/60">
                {columns.map((column) => (
                  <td
                    key={column.id}
                    className={cn(
                      "px-4 py-4 text-ink",
                      column.align === "right" ? "text-right whitespace-nowrap tabular-nums" : "",
                    )}
                  >
                    {column.cell(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <nav aria-label={`Ordenar ${caption}`} className="mb-4 flex flex-wrap items-center gap-2 text-sm font-semibold md:hidden">
        <span className="text-muted">Ordenar por</span>
        {columns.filter((column) => column.sortKey).map((column) => (
          <span key={column.id}>{sortLink(column)}</span>
        ))}
      </nav>
      <ul className="grid gap-3 md:hidden">
        {rows.map((row) => (
          <li key={rowKey(row)} className="rounded-xl border border-line bg-elev p-4 shadow-2xs">
            <dl className="grid gap-3">
              {columns.map((column) => (
                <div key={column.id}>
                  <dt className="text-[11px] font-semibold tracking-wider text-muted uppercase">
                    {column.header}
                  </dt>
                  <dd className="mt-0.5 text-sm wrap-anywhere text-ink">{column.cell(row)}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    </>
  );
};
