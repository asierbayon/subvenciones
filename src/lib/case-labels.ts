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
};
