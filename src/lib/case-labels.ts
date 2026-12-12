export const FAMILY_LABELS: Record<string, string> = {
  importe: "Patrón de importes", estadistica: "Patrón estadístico", registro: "Registro y cargos",
  recurrencia: "Recurrencia", contrato: "Contratos públicos", sanciones: "Sanciones BDNS", fuente_verificada: "Hecho externo verificado",
};
export const DETECTOR_LINKS: Record<string, string> = {
  alert_fraccion: "/alertas/fraccionamiento", alert_outlier: "/alertas/estadistica?tipo=atipico",
  alert_borme_sociedad: "/alertas/sociedades", alert_borme_vinculo: "/alertas/registro",
  alert_vinculo: "/alertas/vinculos", alert_puerta: "/alertas/puertas-giratorias",
  alert_recurrente: "/alertas/concentracion?repeticion=1", alert_contrato: "/alertas/contratos",
  procurement_legacy_lead: "/alertas/contratos",
  programme_share: "/alertas/concentracion", registry_extinction_lead: "/alertas/sociedades",
  sanction_overlap: "/fuentes",
  single_bidder_pattern: "/alertas/contratos",
  procurement_pattern: "/alertas/contratos",
};
export const DETECTOR_LABELS: Record<string,string> = {
  alert_fraccion:'Patrones de importes',alert_outlier:'Importes atípicos',alert_borme_sociedad:'Sociedades',
  alert_borme_vinculo:'Registro compartido',alert_vinculo:'Cargos públicos',alert_puerta:'Posibles puertas giratorias',
  alert_recurrente:'Recurrencia',alert_contrato:'Contratos públicos',procurement_legacy_lead:'Títulos repetidos de contratos',
  programme_share:'Cuota en convocatoria',registry_extinction_lead:'Anuncio registral por verificar',
  sanction_overlap:'Intervalo sancionador por verificar',single_bidder_pattern:'Ofertas frente a pares',procurement_pattern:'Contratos por CPV y periodo',case_verified_fact:'Hecho externo documentado',
};

// A verified fact can be filtered even though it has no standalone detector page.
export const caseDetector = (value: string) => Object.hasOwn(DETECTOR_LABELS, value) ? value : "";

export const investigationScopes = [
  { scope: "discover", label: "Pistas para investigar" },
  { scope: "review", label: "Casos documentados" },
  { scope: "verify", label: "Fuentes por verificar" },
  { scope: "context", label: "Contexto descriptivo" },
];

type InvestigationList = {
  page: number;
  scope?: string;
  detector?: string;
  filters?: { kind: string; q: string; sort: string };
};

// Use the same filter keys for pagination, case details and the link back.
// Only copy fields from the relevant list, never an arbitrary return URL.
export const investigationHref = (list: InvestigationList, detail?: { key: string; lead?: string }) => {
  const params = new URLSearchParams();
  if (detail?.lead) params.set("lead", detail.lead);
  if (list.filters) {
    const { kind, q, sort } = list.filters;
    if (kind) params.set("tipo", kind);
    if (q) params.set("q", q);
    if (sort === "recent") params.set("orden", sort);
  } else if (list.scope && list.scope !== "discover") {
    params.set("scope", list.scope);
    const detector = caseDetector(list.detector ?? "");
    if (detector) params.set("detector", detector);
  }
  if (list.page > 1) params.set("page", String(list.page));
  const path = detail ? `/alertas/casos/${detail.key}` : "/alertas";
  return params.size ? `${path}?${params}` : path;
};
