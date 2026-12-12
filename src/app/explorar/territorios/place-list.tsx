import Link from "@/components/result-link";
import { ArrowRight } from "lucide-react";
import { territoryPath } from "@/components/territory-search";
import { formatCompactEuro, formatNumber } from "@/lib/format";
import type { Territory } from "@/lib/territories";

export const PlaceList = ({ places }: { places: Territory[] }) => (
  <ul className="grid gap-x-8 md:grid-cols-2">
    {places.map(place => (
      <li key={place.key} className="border-t border-line">
        <Link href={`${territoryPath}/${place.key}`} prefetch={false}
          className="group flex h-full items-center justify-between gap-3 py-4 hover:text-accent">
          <span className="min-w-0">
            <span className="block text-xs font-semibold text-muted">
              {place.level}{place.parent && ` · ${place.parent.name}`}
            </span>
            <span className="mt-1 block text-lg leading-tight font-bold wrap-anywhere group-hover:underline">{place.name}</span>
          </span>
          <span className="ml-auto shrink-0 text-right text-sm font-semibold tabular-nums">
            {place.grants ? formatCompactEuro(place.cash) : place.calls ? `${formatNumber(place.calls)} convoc.` : "Sin datos"}
          </span>
          <ArrowRight size={17} aria-hidden="true" className="shrink-0 text-accent transition-transform group-hover:translate-x-1" />
        </Link>
      </li>
    ))}
  </ul>
);

export const Pager = ({ page, pages, href, label }: {
  page: number; pages: number; href: (n: number) => string; label: string;
}) => pages > 1 && (
  <nav aria-label={label} className="mt-4 flex flex-wrap items-center justify-between gap-4 text-sm">
    {page > 1 && <Link className="section-link" href={href(page - 1)}>Anterior</Link>}
    <span className="text-muted">Página {page} de {pages}</span>
    {page < pages && <Link className="section-link" href={href(page + 1)}>Siguiente</Link>}
  </nav>
);
