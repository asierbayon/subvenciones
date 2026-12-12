import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { EmptyState, PageIntro, SetupNeeded } from "@/components/setup-needed";
import { AuthorityPending } from "@/components/authority-pending";
import { InstrumentBadge } from "@/components/instrument-badge";
import { territoryPath } from "@/components/territory-search";
import { pageMetadata } from "@/lib/seo";
import { unlistedRecord } from "@/lib/record-metadata";
import { guard } from "@/lib/db";
import { formatDate, formatEuro, formatEuroExact, formatNumber } from "@/lib/format";
import { parsePageNumber } from "@/lib/page-number";
import { getTerritories, recentGrants, type Territory } from "@/lib/territories";
import { Pager, PlaceList } from "../place-list";

type Props = {
  params: Promise<{key: string}>;
  searchParams: Promise<{organismos?: string; municipios?: string}>;
};

export async function generateMetadata({ params }: Props) {
  const { key } = await params;
  const catalogue = await guard(getTerritories);
  const place = catalogue && catalogue !== "missing" && catalogue.get(key);
  if (!place) return unlistedRecord("Territorios");
  const title = `Subvenciones en ${place.name} · ${place.level}`;
  if (!place.authorities.length) return unlistedRecord(title);
  const grants = `${formatNumber(place.grants)} ${place.grants === 1 ? "concesión" : "concesiones"}`;
  const calls = `${formatNumber(place.calls)} ${place.calls === 1 ? "convocatoria" : "convocatorias"}`;
  return pageMetadata(
    `${territoryPath}/${place.key}`,
    title,
    `${place.level} · ${place.name}. Consulta ${grants} y ${calls} por organismo concedente, con fechas e importes registrados en la BDNS.`,
  );
}

const description = {
  "Municipio": "Ayudas concedidas por el ayuntamiento y sus organismos municipales.",
  "Provincia": "Ayudas de los municipios y de los organismos provinciales, forales o insulares. Las del gobierno autonómico se consultan en su propia ficha.",
  "Comunidad autónoma": "Ayudas del gobierno autonómico y de las administraciones provinciales, insulares y municipales de esta comunidad.",
  "Ciudad autónoma": "Ayudas concedidas por la administración de la ciudad autónoma.",
};

function Summary({ place }: { place: Territory }) {
  const figures = [
    ["Subvenciones dinerarias", place.grants ? formatEuro(place.cash) : "—"],
    ["Concesiones", formatNumber(place.grants)],
    ["Convocatorias", formatNumber(place.calls)],
  ];
  return (
    <>
      <dl className="grid gap-x-5 gap-y-4 border-y-2 border-ink py-5 max-sm:grid-cols-2 sm:grid-cols-[2fr_1fr_1fr]">
        {figures.map(([label, value], i) => (
          <div key={label} className={i === 0 ? "max-sm:col-span-2" : ""}>
            <dt className="text-sm font-semibold text-muted">{label}</dt>
            <dd className="mt-1 font-poster text-[clamp(1.65rem,3.2vw,2.65rem)] leading-tight tracking-tight">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-sm leading-relaxed text-muted">
        {place.from && place.to && <>Concesiones del {formatDate(place.from)} al {formatDate(place.to)}. </>}
        El recuento incluye todos los instrumentos. El importe excluye avales y no acredita pagos.
      </p>
    </>
  );
}

export default async function TerritoryPage({ params, searchParams }: Props) {
  const { key } = await params;
  const filters = await searchParams;
  const catalogue = await guard(getTerritories);
  if (catalogue === "missing") return <SetupNeeded section="Territorios" />;
  if (!catalogue) return <AuthorityPending section="Territorios" />;
  const place = catalogue.get(key);
  if (!place) notFound();
  const ancestors = [place.parent?.parent, place.parent];
  const grants = place.grants ? await recentGrants(place) : [];
  const path = `${territoryPath}/${key}`;
  const pages = Math.max(1, Math.ceil(place.authorities.length / 8));
  const page = Math.min(pages, parsePageNumber(filters.organismos ?? ""));
  const children = [...place.children].sort((a, b) => b.cash - a.cash || a.name.localeCompare(b.name, "es"));
  const childPages = Math.max(1, Math.ceil(children.length / 20));
  const childPage = Math.min(childPages, parsePageNumber(filters.municipios ?? ""));
  return (
    <>
      <nav className="mb-5 flex flex-wrap gap-x-3 gap-y-1 text-sm" aria-label="Territorios">
        <Link href={territoryPath} className="section-link">Buscar otra zona</Link>
        {ancestors.map(p => p && (
          <Link key={p.key} href={`${territoryPath}/${p.key}`} className="font-semibold text-accent underline underline-offset-4">{p.level} · {p.name}</Link>
        ))}
      </nav>
      <PageIntro eyebrow={place.level} title={place.name}>
        <p>{description[place.level]} El territorio corresponde al organismo que concede la ayuda. El beneficiario puede estar en otro lugar.</p>
      </PageIntro>
      {place.authorities.length ? <Summary place={place} /> : (
        <EmptyState title="Sin organismos identificados" action={<Link href="/organismos" className="section-link text-accent">Buscar por organismo</Link>}>
          No hemos podido vincular ningún organismo con este territorio. Puede haber ayudas registradas con otro nombre.
        </EmptyState>
      )}
      {children.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-5 text-sm">
          <a href="#zonas" className="section-link">Ver {place.level === "Provincia" ? "municipios" : "provincias"} ↓</a>
          {place.authorities.length > 0 && <a href="#organismos" className="section-link">Ver organismos ↓</a>}
        </div>
      )}
      {place.authorities.length > 0 && (
        <div className="mt-9 grid gap-10 lg:grid-cols-[1.45fr_1fr]">
          <section className="min-w-0">
            <h2 className="section-title mb-4">Últimas concesiones</h2>
            {grants.length ? (
              <ol className="divide-y divide-line border-y border-line">
                {grants.map(grant => (
                  <li key={grant.id}>
                    <Link href={`/concesiones/${grant.id}`} prefetch={false} className="group block py-4 wrap-anywhere">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
                        {formatDate(grant.date)} <InstrumentBadge value={grant.instrument} />
                        <strong className="ml-auto text-base text-ink tabular-nums">{formatEuroExact(grant.amount)}</strong>
                      </div>
                      <h3 className="mt-2 font-bold group-hover:text-accent group-hover:underline">{grant.beneficiary || "Ver concesión"}</h3>
                      {grant.title && <p className="mt-1 line-clamp-2 text-sm">{grant.title}</p>}
                      <p className="mt-2 text-xs text-muted">{grant.authority}</p>
                    </Link>
                  </li>
                ))}
              </ol>
            ) : <EmptyState compact title="Sin concesiones fechadas">Consulta las convocatorias en la ficha de cada organismo de la zona.</EmptyState>}
          </section>
          <section id="organismos" className="min-w-0">
            <h2 className="section-title mb-4">Quién concede</h2>
            <p className="mb-3 text-sm text-muted">{formatNumber(place.authorities.length)} organismos por importe de subvenciones. Abre una ficha para ver sus beneficiarios y convocatorias.</p>
            <ol className="divide-y divide-line border-y border-line">
              {place.authorities.slice((page - 1) * 8, page * 8).map(a => (
                <li key={a.key}>
                  <Link href={`/organismos/${a.key}${a.grants ? "" : "?tab=convocatorias"}`} prefetch={false}
                    className="group flex items-center justify-between gap-4 py-4 text-sm">
                    <span className="min-w-0 wrap-anywhere">
                      <span className="font-semibold group-hover:text-accent group-hover:underline">{a.name}</span>
                      <span className="mt-1 block text-muted">{a.grants ? formatEuro(a.cash) : "Sin concesiones"} · {formatNumber(a.calls)} convocatorias</span>
                    </span>
                    <ArrowRight aria-hidden="true" size={18} className="shrink-0 text-accent" />
                  </Link>
                </li>
              ))}
            </ol>
            <Pager page={page} pages={pages} label="Organismos" href={n => `${path}?organismos=${n}&municipios=${childPage}#organismos`} />
          </section>
        </div>
      )}
      {children.length > 0 && (
        <section id="zonas" className="mt-10">
          <h2 className="section-title">{place.level === "Provincia" ? "Municipios" : "Provincias"}</h2>
          <p className="mt-2 mb-4 text-sm text-muted">Por importe de subvenciones dinerarias. Estas cifras ya están incluidas en el total.</p>
          <PlaceList places={children.slice((childPage - 1) * 20, childPage * 20)} />
          <Pager page={childPage} pages={childPages} label="Municipios" href={n => `${path}?municipios=${n}&organismos=${page}#zonas`} />
        </section>
      )}
      <p className="mt-9 max-w-3xl text-sm leading-relaxed text-muted">
        Cruzamos la administración de la BDNS con el listado de municipios del INE. Dejamos fuera las ayudas estatales y las administraciones que no podemos identificar de forma inequívoca.
        {" "}<Link className="underline" href="/fuentes">Fuentes y cobertura</Link>
      </p>
    </>
  );
}
