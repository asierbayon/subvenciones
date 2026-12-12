import type { MetadataRoute } from "next";
import { listTerritorialAuthorities } from "@/lib/authority";
import { guard } from "@/lib/db";
import { siteUrl } from "@/lib/seo";
import { buildTerritories } from "@/lib/territories";

const sections = [
  "/", "/explorar", "/explorar/panel", "/explorar/territorios",
  "/beneficiarios", "/concesiones", "/convocatorias", "/organismos",
  "/alertas", "/alertas/hallazgos", "/alertas/detectores",
  "/alertas/calendario", "/alertas/concentracion", "/alertas/contratos",
  "/alertas/directa", "/alertas/estadistica", "/alertas/fraccionamiento",
  "/alertas/puertas-giratorias", "/alertas/puertas-giratorias/consejos",
  "/alertas/registro", "/alertas/sociedades", "/alertas/vinculos",
  "/fuentes", "/fuentes/concesiones", "/calidad", "/metodologia",
  "/contribuir", "/aviso-legal", "/privacidad",
];

const entry = (path: string) => ({ url: new URL(path, siteUrl).href });

// The read-only snapshot is loaded at runtime and stays fixed until restart.
// Cache only the URLs, without retaining a second copy of the territory tree.
let snapshot: MetadataRoute.Sitemap | undefined;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (snapshot) return snapshot;
  const urls = sections.map(entry);
  const authorities = await guard(listTerritorialAuthorities);
  if (!authorities || authorities === "missing") return urls;
  for (const place of buildTerritories(authorities).values()) {
    if (place.authorities.length) urls.push(entry(`/explorar/territorios/${place.key}`));
  }
  for (const row of authorities) {
    if (row.grants || row.calls) urls.push(entry(`/organismos/${row.key}`));
  }
  snapshot = urls;
  return urls;
}
