"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { BookOpen, ScanSearch, BarChart3, Building2, CalendarClock, DoorOpen, FileSignature, Landmark, Network, PieChart, Scissors, Users } from "lucide-react";

import { cn } from "@/lib/utils";

const groups = [
  { title: "Subvenciones", items: [
    { href: "/alertas/fraccionamiento", label: "Patrones de importes", icon: Scissors },
    { href: "/alertas/concentracion", label: "Concentración", icon: PieChart },
    { href: "/alertas/calendario", label: "Calendario", icon: CalendarClock },
    { href: "/alertas/estadistica", label: "Estadística", icon: BarChart3 },
    { href: "/alertas/directa", label: "Concesión directa", icon: FileSignature },
  ] },
  { title: "Contratación", items: [
    { href: "/alertas/contratos", label: "Contratos públicos", icon: Landmark },
  ] },
  { title: "Empresas y cargos", items: [
    { href: "/alertas/vinculos", label: "Vínculos políticos", icon: Users },
    { href: "/alertas/puertas-giratorias", label: "Trayectorias de cargos", icon: DoorOpen },
    { href: "/alertas/sociedades", label: "Sociedades recientes", icon: Building2 },
    { href: "/alertas/registro", label: "Administradores compartidos", icon: Network },
  ] },
];

const items = [
  { href: "/alertas", label: "Destacadas", icon: ScanSearch },
  ...groups.flatMap(group => group.items),
  { href: "/alertas/detectores", label: "Guía de indicadores", icon: BookOpen },
];

export const AlertTypeNav = () => {
  const pathname = usePathname();
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const list = listRef.current;
    const current = list?.querySelector<HTMLElement>('[aria-current="page"]');
    if (list && current && list.scrollWidth > list.clientWidth) {
      list.scrollTo({ left: current.offsetLeft - (list.clientWidth - current.offsetWidth) / 2 });
    }
  }, [pathname]);

  return <nav aria-label="Tipos de alerta" className="mb-7 border-b border-line pb-3">
    <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted">Explorar por tipo de alerta</p>
    <ul ref={listRef} className="relative flex gap-1.5 overflow-x-auto pb-2 sm:flex-wrap sm:overflow-visible sm:pb-0">
      {items.map(({ href, label, icon: Icon }) => {
        const active = pathname === href || (href !== "/alertas" && pathname.startsWith(`${href}/`));
        return <li key={href} className="shrink-0">
          <Link href={href} aria-current={active ? "page" : undefined} className={cn(
            "inline-flex min-h-11 items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40",
            active ? "border-accent-border bg-accent-soft text-accent" : "border-transparent text-muted hover:border-line hover:bg-elev hover:text-ink",
          )}>
            <Icon aria-hidden="true" size={16} className="shrink-0" />{label}
          </Link>
        </li>;
      })}
    </ul>
  </nav>;
};
