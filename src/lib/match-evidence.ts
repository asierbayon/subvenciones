import type { VinculoAlert } from "./alerts";
import type { PuertaAlert } from "./puertas";
import { publicSourceRow } from "./redact-identifiers";

// Client dialogs need only the displayed fields. Filter URLs before serialization,
// since an ExternalLink rendered later in the browser cannot protect the payload.
export const appointmentEvidence = (alert: PuertaAlert) => publicSourceRow({
  supuesto: alert.supuesto,
  cuerpo: alert.cuerpo,
  partido: alert.partido,
  cese: alert.cese,
  fuentePoliticoUrl: alert.fuentePoliticoUrl,
  adminNombre: alert.adminNombre,
  adminCargo: alert.adminCargo,
  empresa: alert.empresa,
  nif: alert.nif,
  fuenteUrl: alert.fuenteUrl,
  fuenteBorme: alert.fuenteBorme,
  organismo: alert.organismo,
  coherencia: alert.coherencia,
  nombramiento: alert.nombramiento,
  items: alert.items.map(({ clase, ref, fecha, importe, titulo, url }) => publicSourceRow({
    clase, fecha, importe, titulo,
    ref: clase === "contrato" ? "" : ref,
    url: clase === "contrato" ? url : "",
  })),
});

export const matchEvidence = (alert: VinculoAlert) => publicSourceRow({
  beneficiarioId: alert.beneficiarioId,
  empresa: alert.empresa,
  nif: alert.nif,
  adminNombre: alert.adminNombre,
  adminCargo: alert.adminCargo,
  n: alert.n,
  anio: alert.anio,
  importeSuma: alert.importeSuma,
  motivo: alert.motivo,
  fuente: alert.fuente,
  fuenteUrl: alert.fuenteUrl,
  items: alert.items.slice(0, 12).map(({ concesionId, fecha, importe, titulo }) =>
    publicSourceRow({ concesionId, fecha, importe, titulo })),
});
