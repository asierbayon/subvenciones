import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { formatNumber } from "@/lib/format";
import { toQuery, type Filters } from "@/lib/params";

type PaginationBarProps = {
  path: string;
  filters: Filters;
  total: number;
  pageSize: number;
  defaultSort?: string;
  anchor?: string;
};

export const PaginationBar = ({ path, filters, total, pageSize, defaultSort = "fecha", anchor = "" }: PaginationBarProps) => (
  <ResultsPagination
    page={filters.page}
    total={total}
    pageSize={pageSize}
    href={(page) => `${path}${toQuery(filters, { page }, defaultSort)}${anchor}`}
  />
);

type ResultsPaginationProps = {
  label?: string;
  page: number;
  total: number;
  pageSize: number;
  href: (page: number) => string;
};

const buttonClass =
  "inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-lg border px-2 text-sm font-medium sm:min-h-9 sm:px-3";

function PageButton({ href, direction }: { href: string | null; direction: "previous" | "next" }) {
  const previous = direction === "previous";
  const content = (
    <>
      {previous && <ChevronLeft aria-hidden="true" size={15} />}
      <span className="@max-[20rem]:sr-only">{previous ? "Anterior" : "Siguiente"}</span>
      {!previous && <ChevronRight aria-hidden="true" size={15} />}
    </>
  );

  // Next can append the fragment twice when revisiting a cached page.
  const PageLink = href?.includes("#") ? "a" : Link;
  return href ? (
    <PageLink
      href={href}
      className={`${buttonClass} border-line-strong bg-elev text-ink transition-colors hover:bg-highlight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40`}
    >
      {content}
    </PageLink>
  ) : (
    <span aria-disabled="true" className={`${buttonClass} cursor-not-allowed border-line bg-subtle/60 text-muted/60`}>
      {content}
    </span>
  );
}

export function ResultsPagination({ page, total, pageSize, href, label = "Paginación" }: ResultsPaginationProps) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 || page > pages ? 0 : (page - 1) * pageSize + 1;
  const to = page > pages ? 0 : Math.min(total, page * pageSize);

  return (
    <nav
      aria-label={label}
      className="mt-6 flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <p className="text-sm text-muted tabular-nums">
        Mostrando {formatNumber(from)}–{formatNumber(to)} de {formatNumber(total)}
      </p>
      <div className="@container flex items-center justify-between gap-2 sm:min-w-84">
        <PageButton direction="previous" href={page > 1 ? href(Math.min(page - 1, pages)) : null} />
        <span className="text-sm font-medium whitespace-nowrap text-muted tabular-nums">
          <span className="sr-only">Página </span>{formatNumber(page)} / {formatNumber(pages)}
        </span>
        <PageButton direction="next" href={page < pages ? href(page + 1) : null} />
      </div>
    </nav>
  );
}
