export type NavItem = {
  href: string;
  label: string;
};

export const projectPath = "/explorar/proyectos";

export const MAIN_LINKS: NavItem[] = [
  { href: "/", label: "Portada" },
  { href: "/explorar", label: "Explorar" },
  { href: projectPath, label: "Proyectos" },
  { href: "/alertas", label: "Investigaciones" },
  { href: "/alertas/detectores", label: "Indicadores" },
  { href: "/metodologia", label: "Metodología" },
];

export const ALERT_LINKS: NavItem[] = [
  { href: "/alertas", label: "Todas las alertas" },
  { href: "/alertas/fraccionamiento", label: "Patrones de importes" },
  { href: "/alertas/concentracion", label: "Concentración" },
  { href: "/alertas/calendario", label: "Calendario" },
  { href: "/alertas/estadistica", label: "Estadística" },
  { href: "/alertas/directa", label: "Concesión directa" },
  { href: "/alertas/contratos", label: "Contratos" },
  { href: "/alertas/vinculos", label: "Vínculos" },
  { href: "/alertas/puertas-giratorias", label: "Trayectorias por verificar" },
  { href: "/alertas/sociedades", label: "Sociedades" },
  { href: "/alertas/registro", label: "Registro" },
];

export const isCurrent = (href: string, pathname: string) => {
  if (href === "/") {
    return pathname === "/";
  }
  if (href === "/alertas") {
    return pathname === "/alertas";
  }
  return pathname === href || pathname.startsWith(`${href}/`);
};
