// Treat underscores in filenames as separators. Keep longer alphanumeric codes intact.
const candidate = /(?<![A-Z0-9])(?:\d{8}|\d{2}\.\d{3}\.\d{3}|[XYZKLM][ -]?\d{7})[ -]?[A-Z](?![A-Z0-9])/gi;
const letters = "TRWAGMYFPDXBNJZSQVHLCKE";

const isPersonalIdentifier = (value: string) => {
  const id = value.toUpperCase().replace(/[ .-]/g, "");
  if (/^[KLM]/.test(id)) return true; // Special personal NIFs: do not expose uncertain matches.
  const number = /^[XYZ]/.test(id) ? `${"XYZ".indexOf(id[0])}${id.slice(1, 8)}` : id.slice(0, 8);
  return letters[Number(number) % 23] === id[8];
};

export const redactPersonalIdentifiers = (text: string) =>
  text.replace(candidate, (value) => isPersonalIdentifier(value) ? "[identificador personal omitido]" : value);

export const safePublicUrl = (url: string) => {
  if (!/^https?:\/\//i.test(url) || /%(?![a-f0-9]{2})/i.test(url)) return "";
  try {
    const parsed = new URL(url);
    if (parsed.username || parsed.password) return "";
    let decoded = url;
    for (let i = 0; i <= 3; i++) {
      const text = decoded.replaceAll("+", " ");
      if (redactPersonalIdentifiers(text) !== text) return "";
      if (!/%[a-f0-9]{2}/i.test(decoded)) return url;
      decoded = decodeURIComponent(decoded);
    }
  } catch {
    return "";
  }
  // Don't publish a deeply encoded link we couldn't fully inspect.
  return "";
};

export const publicSourceRow = <T extends Record<string, unknown>>(row: T): T => Object.fromEntries(
  Object.entries(row).map(([key, value]) => [
    key,
    typeof value !== "string" ? value : key.toLowerCase().includes("url") ? safePublicUrl(value) : redactPersonalIdentifiers(value),
  ]),
) as T;
