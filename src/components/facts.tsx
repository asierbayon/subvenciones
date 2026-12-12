import { ExternalLink as ExternalLinkIcon } from "lucide-react";
import { safePublicUrl } from "@/lib/redact-identifiers";

export const Fact = ({ label, value }: { label: string; value: React.ReactNode }) => (
  <div className="rounded-xl border border-line bg-elev p-4 shadow-2xs">
    <dt className="text-xs font-medium text-muted">{label}</dt>
    <dd className="mt-1 text-sm font-semibold text-ink">{value}</dd>
  </div>
);

export const ExternalLink = ({ href, children }: { href: string; children: React.ReactNode }) => (
  safePublicUrl(href) ? <a
    href={href}
    target="_blank"
    rel="noreferrer"
    className="inline-flex items-center gap-1 font-medium text-accent underline decoration-accent/35 underline-offset-4 transition-colors hover:text-accent-strong hover:decoration-accent"
  >
    <span>{children}</span>
    <ExternalLinkIcon aria-hidden="true" size={12} className="shrink-0 opacity-75" />
    <span className="sr-only"> (se abre en una pestaña nueva)</span>
  </a> : <span>{children} (enlace no disponible)</span>
);

export const Kpi = ({ label, value, hint }: { label: string; value: string; hint?: string }) => (
  <article className="min-w-0 rounded-lg border border-ink bg-elev p-3 first:shadow-[3px_3px_0_var(--flame)] sm:p-5">
    <p className="font-mono text-[10px] font-bold tracking-wider text-muted uppercase sm:text-xs">{label}</p>
    <p className="mt-2 text-xl leading-tight font-extrabold tracking-[-.04em] wrap-anywhere text-ink tabular-nums sm:text-3xl">
      {value}
    </p>
    {hint ? <p className="mt-1.5 text-xs text-muted">{hint}</p> : null}
  </article>
);
