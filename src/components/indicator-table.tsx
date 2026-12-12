import Link from "@/components/result-link";
import { indicatorGrantHref } from "@/lib/indicators";
import { alertLinkClass } from "@/components/alert-ui";

type Agency = { id: number; organismo: string; ccaa: string };

type IndicatorTableProps<T extends Agency> = {
  caption: string;
  minimum?: string;
  statisticalSample?: boolean;
  rows: T[];
  columns: { label: string; render: (row: T) => React.ReactNode }[];
  detail?: (row: T) => React.ReactNode;
};

export function IndicatorTable<T extends Agency>({ caption, rows, columns, detail, minimum, statisticalSample }: IndicatorTableProps<T>) {
  return (
    <table className="w-full border-separate border-spacing-0 text-sm max-lg:block lg:rounded-xl lg:border lg:border-line lg:bg-elev">
      <caption className="sr-only">{caption}</caption>
      <thead className="text-muted max-lg:sr-only">
        <tr>
          <th scope="col" className="border-b border-ink px-4 py-3 text-left">
            Organismo
          </th>
          {columns.map(({ label }) => (
            <th key={label} scope="col" className="border-b border-ink px-4 py-3 text-right text-balance">
              {label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="max-lg:grid max-lg:gap-3">
        {rows.map((row) => (
          <tr
            key={row.id}
            className="hover:bg-highlight/50 max-lg:block max-lg:rounded-xl max-lg:border max-lg:border-line max-lg:bg-elev max-lg:p-4 lg:not-last:[&>*]:border-b lg:not-last:[&>*]:border-line"
          >
            <th scope="row" className="text-left font-normal max-lg:mb-3 max-lg:block lg:max-w-sm lg:px-4 lg:py-4">
              <Link href={indicatorGrantHref(row, minimum, statisticalSample)} className={alertLinkClass}>
                {row.organismo}
              </Link>
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-muted">
                {row.ccaa}
                {detail?.(row)}
              </div>
            </th>
            {columns.map(({ label, render }) => (
              <td
                key={label}
                className="text-right font-semibold tabular-nums max-lg:flex max-lg:items-center max-lg:justify-between max-lg:gap-3 max-lg:py-1 lg:px-4 lg:py-3"
              >
                <span className="text-left font-normal text-muted lg:hidden" aria-hidden="true">
                  {label}
                </span>
                {render(row)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
