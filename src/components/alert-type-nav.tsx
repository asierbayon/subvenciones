"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, BookOpen, ScanSearch, BarChart3, Building2, CalendarClock, DoorOpen, FileSignature, Landmark, Network, PieChart, Scissors, Users } from "lucide-react";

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
  if (pathname === "/alertas/detectores") return null;

  return (
    <nav aria-label="Tipos de alerta" className="mb-7 border-b border-line pb-4">
      <details key={pathname} className="group">
        <summary className="flex w-fit cursor-pointer list-none items-center gap-2 text-sm font-semibold text-accent [&::-webkit-details-marker]:hidden">
          <ScanSearch size={18} aria-hidden="true" />
          {items.find(item => item.href === pathname && pathname !== "/alertas")?.label ?? "Explorar por tipo de alerta"}
          <ChevronDown className="transition-transform group-open:rotate-180" size={16} aria-hidden="true" />
        </summary>
        <ul className="mt-4 grid gap-1 sm:grid-cols-2 lg:grid-cols-3">
          {items.map(({ href, label, icon: Icon }) => (
            <li key={href}>
              <Link href={href} aria-current={pathname === href ? "page" : undefined}
                className={cn(
                  "flex min-h-11 items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  pathname === href ? "bg-accent-soft text-accent" : "text-muted hover:bg-elev hover:text-ink",
                )}>
                <Icon aria-hidden="true" size={16} />{label}
              </Link>
            </li>
          ))}
        </ul>
      </details>
    </nav>
  );
};
