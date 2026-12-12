import { ProjectBanner } from "@/components/project-links";
import Link from "next/link";
import { ArrowRight, ChartColumn, Radio } from "lucide-react";
import { ArchiveSearch } from "@/components/archive-search";
import { TerritoryBanner } from "@/components/territory-search";
import { Categories } from "@/components/categories";
import { PageIntro } from "@/components/setup-needed";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata(
  "/explorar",
  "Buscador de subvenciones públicas en España",
  "Busca ayudas por entidad, organismo, NIF o código BDNS. Explora las convocatorias y las concesiones de tu municipio, provincia o comunidad autónoma.",
);

const Page = () => (
  <>
    <PageIntro eyebrow="Explorar" title="¿Dónde va tu dinero?">
      <p>El boletín oficial tiene miles de páginas. Tú tienes un buscador. Prueba con una entidad, un organismo, un NIF o un código BDNS.</p>
    </PageIntro>
    <ArchiveSearch />
    <TerritoryBanner />
    <ProjectBanner />
    <section aria-labelledby="categorias" className="border-y border-line py-8">
      <h2 id="categorias" className="section-title mb-5">La cuenta, por partes.</h2>
      <Categories />
    </section>
    <div className="mt-8 grid gap-5 md:grid-cols-2">
      {[
        { href: "/explorar/panel", title: "Panel de cifras", description: "Cambia de año, compara territorios y separa las subvenciones de los avales.", icon: ChartColumn },
        { href: "/fuentes/concesiones", title: "BDNS reciente", description: "Lo último que hemos consultado en la BDNS, separado del histórico.", icon: Radio },
      ].map(({ href, title, description, icon: Icon }) => (
        <Link href={href} key={href} className="group flex items-center gap-5 rounded-xl border border-line bg-elev p-5 transition-colors hover:border-accent">
          <Icon aria-hidden="true" size={26} className="shrink-0 text-accent" />
          <div>
            <h2 className="text-xl font-bold group-hover:text-accent">{title}</h2>
            <p className="mt-1 text-sm text-muted">{description}</p>
          </div>
          <ArrowRight aria-hidden="true" size={20} className="ml-auto shrink-0 transition-transform group-hover:translate-x-1" />
        </Link>
      ))}
    </div>
  </>
);

export default Page;
