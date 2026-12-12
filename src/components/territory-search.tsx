import Link from "next/link";
import { ArrowRight, MapPin } from "lucide-react";
import { TerritoryField } from "@/components/territory-field";

export const territoryPath = "/explorar/territorios";

export const TerritorySearch = ({ query = "" }: { query?: string }) => (
  <form action={territoryPath} role="search" aria-label="Territorios"
    className="relative flex min-w-0 items-center gap-2 rounded-xl border border-ink bg-elev p-2 pl-3 focus-within:ring-2 focus-within:ring-accent/40 sm:gap-3 sm:pl-4">
    <MapPin size={21} aria-hidden="true" className="shrink-0 text-accent" />
    <TerritoryField query={query} path={territoryPath} />
  </form>
);

export const TerritoryBanner = () => (
  <section className="my-8 grid items-center gap-4 rounded-xl border border-ink bg-accent-soft p-4 sm:p-6 md:grid-cols-2 lg:gap-10" aria-labelledby="zona">
    <div>
      <h2 id="zona" className="text-2xl font-extrabold tracking-tight sm:text-3xl">
        <Link className="group inline-flex items-center gap-2 hover:text-accent" href={territoryPath}>
          ¿Qué pasa en tu zona? <ArrowRight size={22} className="shrink-0 transition-transform group-hover:translate-x-1" aria-hidden="true" />
        </Link>
      </h2>
      <p className="mt-1 text-sm sm:text-base">Consulta las ayudas de tu municipio, provincia o comunidad autónoma.</p>
    </div>
    <TerritorySearch />
  </section>
);
