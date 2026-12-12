import type { Metadata } from "next";
import { parsePageNumber } from "@/lib/page-number";
import type { SearchParams } from "@/lib/params";

export const siteUrl = new URL(process.env.SITE_URL || "https://pagastu.es");

export function pageMetadata(path: string, title: string, description: string): Metadata {
  const url = new URL(path, siteUrl).href;
  return {
    title,
    description,
    alternates: { canonical: url },
    // Inherit the nearest Open Graph image, alt text and clean social URL from Next.
  };
}

// Keep organic pagination discoverable. Free text, filters and alternative
// orderings should never appear in a preview URL or generate an index of queries.
const filters = new Set([
  "q", "ccaa", "sector", "tipo", "instrumento", "organismo", "organismoExacto",
  "organismoNormalizado", "desde", "hasta", "min", "max", "mrr", "muestraEstadistica",
  "vista", "sort", "dir", "scope", "orden", "detector", "anio", "vehiculos", "repeticion",
]);

export async function listingMetadata(
  path: string, title: string, description: string, searchParams: Promise<SearchParams>,
): Promise<Metadata> {
  const params = await searchParams;
  if (Object.entries(params).some(([key, value]) => filters.has(key) && Boolean(value))) {
    return { ...pageMetadata(path, title, description), robots: { index: false, follow: true } };
  }
  const page = parsePageNumber(typeof params.page === "string" ? params.page : "");
  if (page > 1 && path !== "/explorar/panel" && path !== "/explorar/territorios") {
    return pageMetadata(`${path}?page=${page}`, `${title} · Página ${page}`, description);
  }
  return pageMetadata(path, title, description);
}
