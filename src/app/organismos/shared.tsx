import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import type { Authority } from "@/lib/authority";
import { formatNumber } from "@/lib/format";

export function authorityLabel(row: Authority) {
  const name = row.body || row.department || row.name || row.administration || "Organismo sin identificar";
  const parents = new Set([row.administration, row.department, row.name]);
  parents.delete(name);
  return { name, context: [...parents].filter(Boolean).join(" · ") };
}

export function AuthorityPager({ page, pages, href, label }: {
  page: number; pages: number; href: (n: number) => string; label: string;
}) {
  if (pages <= 1) return null;
  const button = "inline-flex min-h-11 items-center gap-2 rounded-lg border border-ink bg-elev px-3 font-bold hover:bg-highlight";
  return (
    <nav aria-label={label} className="mt-5 grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-sm">
      {page > 1 && (
        <Link href={href(page - 1)} aria-label="Anterior" className={button + " justify-self-start"}>
          <ArrowLeft size={16} aria-hidden /><span className="hidden sm:inline">Anterior</span>
        </Link>
      )}
      <span className="col-start-2 text-center text-muted tabular-nums">Página {formatNumber(page)} de {formatNumber(pages)}</span>
      {page < pages && (
        <Link href={href(page + 1)} aria-label="Siguiente" className={button + " justify-self-end"}>
          <span className="hidden sm:inline">Siguiente</span><ArrowRight size={16} aria-hidden />
        </Link>
      )}
    </nav>
  );
}
