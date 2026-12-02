import Link from "next/link";
import { ArrowUpRight, BarChart3, Building2, CalendarClock, DoorOpen, FileSignature, Landmark, Network, PieChart, Scissors, Users } from "lucide-react";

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

export const AlertTypeNav = () => <nav aria-labelledby="tipos-alerta" className="rounded-xl border border-line bg-elev p-4 lg:sticky lg:top-24">
  <h2 id="tipos-alerta" className="font-display text-base font-bold">Tipo de alerta</h2>
  <p className="mt-1 text-xs leading-relaxed text-muted">Elige un tema para ver sus datos y filtros.</p>
  <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:mt-5 lg:grid-cols-1 lg:gap-5">
    {groups.map(group => <div key={group.title} className="contents lg:block">
      <h3 className="mb-1.5 hidden text-xs font-semibold text-muted lg:block">{group.title}</h3>
      <ul className="contents lg:grid lg:gap-0.5">{group.items.map(({ href, label, icon: Icon }) => <li key={href}>
        <Link href={href} className="group flex h-full min-h-11 items-center gap-2 rounded-lg border border-line px-2 py-2 text-xs transition-colors hover:bg-accent-soft hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 sm:text-sm lg:gap-2.5 lg:border-0">
          <Icon aria-hidden="true" size={17} className="shrink-0 text-accent" /><span>{label}</span>
        </Link>
      </li>)}</ul>
    </div>)}
  </div>
  <Link href="/alertas/detectores" className="mt-4 flex min-h-11 items-center justify-between gap-2 border-t border-line pt-4 text-xs font-medium text-accent hover:underline">Guía de los indicadores <ArrowUpRight aria-hidden="true" size={15} /></Link>
</nav>;
