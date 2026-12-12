"use client";

import { useEffect, useRef, useState } from "react";
import { Menu, Search, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ALERT_LINKS, isCurrent, MAIN_LINKS, projectPath } from "@/components/nav-items";
import { cn } from "@/lib/utils";

const alertItems = ALERT_LINKS.filter((link) => link.href !== "/alertas");

export const SearchForm = () => {
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const focusSearch = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.altKey || event.metaKey || event.ctrlKey ||
        (event.target instanceof HTMLElement && event.target.closest("input, textarea, select, [contenteditable]"))) return;
      event.preventDefault();
      input.current?.focus();
    };
    window.addEventListener("keydown", focusSearch);
    return () => window.removeEventListener("keydown", focusSearch);
  }, []);

  return (
    <form action="/buscar" role="search" className="relative flex min-w-0 items-center max-sm:w-10 max-sm:focus-within:absolute max-sm:focus-within:inset-x-3 max-sm:focus-within:z-10 max-sm:focus-within:m-0 max-sm:focus-within:w-auto max-sm:focus-within:bg-paper sm:w-56 lg:w-44 xl:w-56">
      <Search size={18} aria-hidden="true" className="pointer-events-none absolute left-2.5 text-ink max-sm:left-[11px] sm:left-3.5" />
      <input
        ref={input}
        onKeyDown={(event) => {
          if (event.key === "Escape" && !event.currentTarget.value) event.currentTarget.blur();
        }}
        name="q"
        type="search"
        aria-label="Buscar convocatoria, organismo o NIF"
        placeholder="Buscar…"
        className="peer h-10 min-w-0 flex-1 rounded-lg border border-ink bg-transparent pr-1 pl-8 text-base placeholder:text-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 max-sm:placeholder:text-transparent max-sm:focus:placeholder:text-muted sm:pr-10 sm:pl-10 sm:text-sm lg:max-[1120px]:pr-2"
      />
      <kbd aria-hidden="true" className="pointer-events-none absolute right-3 hidden size-5 place-items-center rounded border border-line bg-paper text-xs text-muted sm:peer-placeholder-shown:grid peer-focus:invisible lg:max-[1120px]:peer-placeholder-shown:hidden">/</kbd>
    </form>
  );
};

export const PrimaryNav = () => {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const pathname = usePathname();
  const indicatorPage = pathname === "/alertas/detectores" || alertItems.some((link) => isCurrent(link.href, pathname));

  return (
    <nav
      aria-label="Secciones"
      className="order-last lg:order-none lg:h-full"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          setOpen(false);
          trigger.current?.focus();
        }
      }}
    >
      <button type="button" ref={trigger} aria-expanded={open} aria-controls="sections" aria-label="Menú"
        onClick={() => setOpen(!open)}
        className="grid size-10 cursor-pointer place-items-center rounded-full hover:bg-subtle lg:hidden">
        {open ? <X size={22} /> : <Menu size={22} />}
      </button>
      <div id="sections" className={cn(
        "absolute inset-x-0 top-full flex-col border-b border-line bg-paper px-5 py-3 shadow-lg lg:static lg:flex lg:h-full lg:flex-row lg:gap-3 min-[1120px]:gap-5 lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none xl:gap-8",
        open ? "flex" : "hidden",
      )}>
        {MAIN_LINKS.map((link) => {
          const active = link.href === "/explorar"
            ? !isCurrent(projectPath, pathname) && ["/explorar", "/buscar", "/convocatorias", "/concesiones", "/beneficiarios", "/organismos"].some((path) => isCurrent(path, pathname))
            : link.href === "/metodologia"
              ? ["/metodologia", "/fuentes", "/calidad"].some((path) => isCurrent(path, pathname))
              : link.href === "/alertas/detectores"
                ? indicatorPage
                : link.href === "/alertas"
                  ? pathname.startsWith("/alertas") && !indicatorPage
                  : isCurrent(link.href, pathname);

          return (
            <Link
              key={link.href}
              href={link.href}
              aria-current={active ? "page" : undefined}
              onClick={() => setOpen(false)}
              className={cn(
                "primary-link inline-flex min-h-11 items-center text-[15px] lg:max-[1120px]:text-sm font-bold whitespace-nowrap transition-colors",
                active ? "text-accent lg:text-ink" : "text-ink hover:text-accent",
              )}
            >
              {link.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
};

export const AlertSubNav = () => {
  const pathname = usePathname();
  if (!pathname.startsWith("/alertas")) {
    return null;
  }

  return (
    <div className="border-t border-line/80 bg-subtle/60">
      <nav
        aria-label="Indicadores de alerta"
        className="mx-auto flex max-w-7xl items-center gap-1.5 overflow-x-auto px-4 py-2 sm:px-6 lg:px-8"
      >
        <span className="mr-1 shrink-0 text-[11px] font-semibold tracking-wider text-muted uppercase">
          Alertas
        </span>
        {alertItems.map((link) => {
          const active = isCurrent(link.href, pathname);
          return (
            <Link
              key={link.href}
              href={link.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "shrink-0 rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40",
                active
                  ? "bg-accent text-accent-ink shadow-2xs"
                  : "text-muted hover:bg-elev hover:text-ink",
              )}
            >
              {link.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
};
