import { formatCompactEuro, formatDate, formatEuro, formatNumber, shorten } from "@/lib/format";
import { cn } from "@/lib/utils";
import Link from "@/components/result-link";

type Point = { label: string; n: number; importe: number; slug?: string; title?: string };
type YearPoint = { anio: number; n: number; importe: number };

const maxImporte = (rows: { importe: number }[]) =>
  rows.reduce((highest, row) => (row.importe > highest ? row.importe : highest), 0);

export const YearChart = ({ data, href, endDate }: {
  data: YearPoint[];
  href?: (year: number) => string;
  endDate: string | null;
}) => {
  const highest = maxImporte(data);
  if (data.length === 0 || highest <= 0) {
    return <p className="mt-4 rounded-lg bg-subtle p-3 text-sm text-muted">Sin importes positivos en este periodo.</p>;
  }
  const partialYear = endDate && !endDate.endsWith("-12-31") ? Number(endDate.slice(0, 4)) : null;
  const showsPartialYear = data.some((item) => item.anio === partialYear);

  return (
    <>
      <div
        className="mt-4 flex h-64 items-end gap-1 overflow-x-auto border-b border-line pb-3 sm:gap-3"
        role="group"
        aria-label="Importe concedido por año"
      >
        {data.map((item) => {
          const height = Math.max(0, (item.importe / highest) * 100);
          const content = <>
              <span className="text-center text-[10px] leading-tight font-semibold text-muted tabular-nums sm:text-xs">
                {formatCompactEuro(item.importe)}
              </span>
              <div className="flex min-h-0 flex-1 items-end">
                {height > 0 && (
                  <div
                    className="w-full min-h-px bg-flame transition-colors group-hover:bg-ink"
                    style={{ height: `${height}%` }}
                  />
                )}
              </div>
              <span className="text-center text-xs font-semibold text-ink tabular-nums">
                {item.anio}{item.anio === partialYear && "*"}
              </span>
            </>;
          const className = "group flex h-full min-w-12 flex-1 flex-col justify-end gap-1.5";
          return href ? <Link href={href(item.anio)} aria-label={`${item.anio}: ${formatEuro(item.importe)}; ver concesiones`} key={item.anio} className={className}>{content}</Link> : <div key={item.anio} className={className}>{content}</div>;
        })}
      </div>
      {showsPartialYear ? (
        <p className="mt-2 text-xs text-muted">* El índice incluye concesiones hasta el {formatDate(endDate)}.</p>
      ) : null}
    </>
  );
};

export const HorizontalBars = ({ data, href }: { data: Point[]; href?: (point: Point) => string }) => {
  const highest = maxImporte(data);
  if (data.length === 0 || highest <= 0) {
    return <p className="mt-4 rounded-lg bg-subtle p-3 text-sm text-muted">Sin importes positivos para esta vista.</p>;
  }

  return (
    <ul className="mt-4 grid grid-cols-1 gap-3.5">
      {data.map((item) => {
        const width = Math.max(0, (item.importe / highest) * 100);
        return (
          <li key={item.slug ?? item.label}>
            <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
              {href ? <Link href={href(item)} className="min-w-0 truncate font-medium text-accent underline" title={item.title ?? item.label}>{shorten(item.label, 52)}</Link> : <span className="min-w-0 truncate font-medium text-ink" title={item.title ?? item.label}>{shorten(item.label, 52)}</span>}
              <span className="shrink-0 text-xs font-semibold tabular-nums text-muted">
                {formatCompactEuro(item.importe)}
              </span>
            </div>
            <div className="h-2.5 overflow-hidden bg-subtle">
              <span
                className="block h-full bg-flame"
                style={{ width: `${width}%` }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
};

export const DataTable = ({
  data,
  firstColumn,
  nowrapLabel = false,
}: {
  data: Point[];
  firstColumn: string;
  nowrapLabel?: boolean;
}) => data.length ? (
  <details className="mt-4">
    <summary className="cursor-pointer text-xs font-semibold text-accent hover:text-accent-strong hover:underline underline-offset-4">
      Ver tabla de datos
    </summary>
    <div className="mt-3 overflow-x-auto rounded-lg border border-line">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="border-b border-line bg-subtle/70 text-left text-xs font-semibold text-muted">
            <th scope="col" className="px-3 py-2">
              {firstColumn}
            </th>
            <th scope="col" className="px-3 py-2 text-right">
              Concesiones
            </th>
            <th scope="col" className="px-3 py-2 text-right">
              Importe
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {data.map((row) => (
            <tr key={row.slug ?? row.label} className="transition-colors hover:bg-highlight/50">
              <th
                scope="row"
                title={row.title}
                className={cn("px-3 py-2 text-left font-medium text-ink", nowrapLabel && "whitespace-nowrap")}
              >
                {row.label}
              </th>
              <td className="px-3 py-2 text-right tabular-nums text-muted">{formatNumber(row.n)}</td>
              <td className="px-3 py-2 text-right font-medium tabular-nums text-ink">{formatEuro(row.importe)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </details>
) : null;

export const YearTable = ({ data }: { data: YearPoint[] }) => (
  <DataTable
    firstColumn="Año"
    data={data.map((row) => ({ label: String(row.anio), n: row.n, importe: row.importe }))}
  />
);
