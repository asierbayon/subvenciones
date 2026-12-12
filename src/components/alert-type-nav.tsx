"use client";

import Link from "@/components/result-link";
import { usePathname } from "next/navigation";
import { ArrowLeft, ChevronDown, BookOpen, ScanSearch } from "lucide-react";

import { CopyLink } from "@/components/copy-link";
import { indicators } from "@/lib/indicators";
import { cn } from "@/lib/utils";

const items = [
  { href: "/alertas", label: "Investigaciones" },
  ...Object.entries(indicators).map(([id, { label }]) => ({ href: `/alertas/${id}`, label })),
  { href: "/alertas/detectores", label: "Todos los indicadores" },
];

export const AlertTypeNav = () => {
  const pathname = usePathname();
  if (pathname === "/alertas/detectores" || pathname.startsWith("/alertas/casos/")) return null;

  const isIndicator = items.some((item) => item.href === pathname && pathname !== "/alertas");
  return (
    <nav aria-label="Indicadores" className="mb-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-semibold">
      {isIndicator && (
        <Link href="/alertas/detectores" className="mr-auto inline-flex items-center gap-2 text-accent hover:underline">
          <ArrowLeft size={17} aria-hidden="true" /> Todos los indicadores
        </Link>
      )}
      <details key={pathname} className={cn("group min-w-0 grow open:basis-full", isIndicator && "max-sm:hidden")}>
        <summary className="flex w-fit cursor-pointer list-none items-center gap-2 text-sm font-semibold text-accent [&::-webkit-details-marker]:hidden">
          {isIndicator ? <BookOpen size={16} aria-hidden="true" /> : <ScanSearch size={18} aria-hidden="true" />}
          {isIndicator ? "Cambiar indicador" : "Explorar por tipo de alerta"}
          <ChevronDown className="transition-transform group-open:rotate-180" size={16} aria-hidden="true" />
        </summary>
        <ul className="mt-4 grid gap-1 sm:grid-cols-2 lg:grid-cols-3">
          {items.map(({ href, label }) => (
            <li key={href}>
              <Link
                href={href}
                aria-current={pathname === href ? "page" : undefined}
                className={cn(
                  "flex min-h-11 items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  pathname === href ? "bg-accent-soft text-accent" : "text-muted hover:bg-elev hover:text-ink",
                )}
              >
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </details>
      {isIndicator && <CopyLink />}
    </nav>
  );
};
