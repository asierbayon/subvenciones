export const FAMILY_LABELS: Record<string, string> = {
  importe: "Patrón de importes", estadistica: "Importe atípico", registro: "Registro y cargos",
  recurrencia: "Recurrencia", contrato: "Contratos públicos", sanciones: "Sanciones BDNS", fuente_verificada: "Hecho externo verificado",
};
export const DETECTOR_LINKS: Record<string, string> = {
  alert_fraccion: "/alertas/fraccionamiento", alert_outlier: "/alertas/estadistica?tipo=outlier",
  alert_borme_sociedad: "/alertas/sociedades", alert_borme_vinculo: "/alertas/registro",
  alert_vinculo: "/alertas/vinculos", alert_puerta: "/alertas/puertas-giratorias",
  alert_recurrente: "/alertas/concentracion", alert_contrato: "/alertas/contratos",
  procurement_legacy_lead: "/alertas/contratos",
  programme_share: "/alertas/concentracion", registry_extinction_lead: "/alertas/sociedades",
  sanction_overlap: "/fuentes",
  single_bidder_pattern: "/alertas/contratos",
  procurement_pattern: "/alertas/contratos",
};
export const DETECTOR_LABELS: Record<string,string> = {
  alert_fraccion:'Patrones de importes',alert_outlier:'Importes atípicos',alert_borme_sociedad:'Sociedades',
  alert_borme_vinculo:'Registro compartido',alert_vinculo:'Cargos públicos',alert_puerta:'Trayectorias',
  alert_recurrente:'Recurrencia',alert_contrato:'Contratos públicos',procurement_legacy_lead:'Títulos repetidos de contratos',
  programme_share:'Cuota en convocatoria',registry_extinction_lead:'Anuncio registral por verificar',
  sanction_overlap:'Intervalo sancionador por verificar',single_bidder_pattern:'Ofertas frente a pares',procurement_pattern:'Contratos por CPV y periodo',case_verified_fact:'Hecho externo documentado',
};
