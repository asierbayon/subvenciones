import type { ReactNode } from "react";
import Link from "@/components/result-link";
import { ChevronDown, FileText, type LucideIcon } from "lucide-react";
import { formatDate, formatEuroExact, formatNumber } from "@/lib/format";

export const link = "font-semibold text-accent underline decoration-accent/35 underline-offset-4 hover:decoration-current";
export const rows = "divide-y divide-line text-sm [&>li]:py-3";
export const limit = 12;

export function Disclosure({ title, count, icon: Icon = FileText, children }: {
  title: string; count?: number; icon?: LucideIcon; children: ReactNode;
}) {
  if (count === 0) return null;
  return (
    <details className="border-b border-line open:[&>summary>svg:last-child]:rotate-180">
      <summary className="flex min-h-15 cursor-pointer list-none items-center gap-3 py-3 font-bold hover:text-accent [&::-webkit-details-marker]:hidden">
        <Icon aria-hidden size={19} className="shrink-0 text-accent" />
        {title}
        {count != null && <span className="shrink-0 rounded bg-subtle px-2 py-0.5 font-mono text-xs">{formatNumber(count)}</span>}
        <ChevronDown aria-hidden size={18} className="ml-auto shrink-0" />
      </summary>
      <div className="pb-4 text-sm">
        {count != null && count > limit && <p className="mb-2 text-xs text-muted">Primeras {limit} referencias de {formatNumber(count)}. El JSON incluye todas.</p>}
        {children}
      </div>
    </details>
  );
}

export function Grants({ grants }: { grants: Record<string, unknown>[] }) {
  return (
    <ul className={rows}>
      {grants.slice(0, limit).map(grant => (
        <li key={String(grant.id)} className="grid grid-cols-[1fr_auto] items-baseline gap-x-2 sm:grid-cols-[12rem_1fr_auto]">
          <Link className={link} href={`/concesiones/${grant.id}`}>Concesión {String(grant.id)}</Link>
          <span className="text-muted max-sm:row-start-2">{formatDate(String(grant.fecha ?? ""))}</span>
          <strong className="text-right tabular-nums">{formatEuroExact(typeof grant.importe === "number" ? grant.importe : null)}</strong>
          {!!grant.titulo && <p className="col-span-full mt-1 text-sm text-muted">{String(grant.titulo)}</p>}
        </li>
      ))}
    </ul>
  );
}
