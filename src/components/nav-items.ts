export const repositoryUrl = "https://github.com/asierbayon/subvenciones";

export type NavItem = {
  href: string;
  label: string;
};

export const projectPath = "/explorar/proyectos";
export const puertasLink = { href: "/alertas/puertas-giratorias", label: "Puertas giratorias" };

export const MAIN_LINKS: NavItem[] = [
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
  puertasLink,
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

export const currentSection = (pathname: string) => {
  if (isCurrent(projectPath, pathname)) return projectPath;
  if (pathname.startsWith("/alertas/")) {
    const indicator = ALERT_LINKS.some(link => isCurrent(link.href, pathname));
    return indicator || pathname === "/alertas/detectores" ? "/alertas/detectores" : "/alertas";
  }
  if (["/metodologia", "/fuentes", "/calidad"].some(path => isCurrent(path, pathname))) return "/metodologia";
  if (["/explorar", "/buscar", "/convocatorias", "/concesiones", "/beneficiarios", "/organismos"].some(path => isCurrent(path, pathname))) {
    return "/explorar";
  }
  return pathname;
};
