export const analyticsKey = "pagastu.analytics.v1";
const consentDuration = 180 * 24 * 60 * 60 * 1000;

export function analyticsPreference(value: string | null, now = Date.now()) {
  // Existing opt-ins are bare timestamps. A refusal must never parse as one.
  if (!value) return "unset";
  const declined = value.startsWith("off:");
  const time = Number(declined ? value.slice(4) : value);
  if (!Number.isSafeInteger(time) || time <= 0 || time > now || now - time >= consentDuration) return "unset";
  return declined ? "off" : "on";
}

export function hasConsent(value: string | null, now = Date.now()) {
  return analyticsPreference(value, now) === "on";
}

// Never forward arbitrary paths, beneficiary IDs, case keys or search terms.
const sections = new Set([
  "alertas", "aviso-legal", "beneficiarios", "buscar", "calidad", "concesiones", "convocatorias",
  "explorar", "fuentes", "metodologia", "organismos", "privacidad",
]);

export function pageView(pathname: string, website: string, hostname: string) {
  const section = pathname.split("/")[1];
  if (pathname !== "/" && !sections.has(section)) return false;
  return { website, hostname, url: "/" + section };
}
