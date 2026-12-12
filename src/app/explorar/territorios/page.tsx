import Link from "next/link";
import { EmptyState, PageIntro, SetupNeeded } from "@/components/setup-needed";
import { AuthorityPending } from "@/components/authority-pending";
import { TerritorySearch, territoryPath } from "@/components/territory-search";
import { guard } from "@/lib/db";
import { formatNumber } from "@/lib/format";
import type { SearchParams } from "@/lib/params";
import { listingMetadata } from "@/lib/seo";
import { parsePageNumber } from "@/lib/page-number";
import { findTerritories, getTerritories } from "@/lib/territories";
import { Pager, PlaceList } from "./place-list";

export function generateMetadata({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return listingMetadata(
    "/explorar/territorios",
    "Subvenciones por municipio, provincia y comunidad autónoma",
    "Busca tu localidad y descubre qué administraciones conceden subvenciones, cuánto suman las ayudas y qué entidades las reciben.",
    searchParams,
  );
}

export default async function Territories({ searchParams }: {
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const catalogue = await guard(getTerritories);
  if (catalogue === "missing") return <SetupNeeded section="Territorios" />;
  if (!catalogue) return <AuthorityPending section="Territorios" />;
  const places = q ? findTerritories(catalogue, q) : [...catalogue.values()]
    .filter(place => !place.parent).sort((a, b) => a.name.localeCompare(b.name, "es"));
  const size = 24;
  const pages = Math.max(1, Math.ceil(places.length / size));
  const page = Math.min(parsePageNumber(params.page ?? ""), pages);
  return (
    <>
      <PageIntro eyebrow="Territorios" title="¿Qué pasa en tu zona?">
        <p>Busca tu municipio, provincia o comunidad autónoma. Descubre qué organismos conceden las ayudas y quién las recibe.</p>
      </PageIntro>
      <div className="max-w-2xl"><TerritorySearch query={q} key={q} /></div>
      <section className="mt-9">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="section-title">{q ? `${formatNumber(places.length)} resultados` : "Comunidades y ciudades autónomas"}</h2>
          {q && <Link href={territoryPath} className="section-link">Ver todos los territorios</Link>}
        </div>
        {places.length ? (
          <>
            <p className="mt-2 mb-5 text-sm text-muted">
              Los importes suman subvenciones dinerarias según la administración que las concede. El beneficiario puede estar en otro lugar.
            </p>
            <PlaceList places={places.slice((page - 1) * size, page * size)} />
            <Pager page={page} pages={pages} label="Resultados de territorios"
              href={n => `${territoryPath}?q=${encodeURIComponent(q)}&page=${n}`} />
          </>
        ) : <div className="mt-5"><EmptyState>Prueba con otra parte del nombre o con el código INE de cinco cifras del municipio.</EmptyState></div>}
      </section>
    </>
  );
}
