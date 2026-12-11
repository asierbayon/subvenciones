import Link from "next/link";
import { ArrowRight, ChartColumn, Radio } from "lucide-react";
import { ArchiveSearch } from "@/components/archive-search";
import { Categories } from "@/components/categories";
import { PageIntro } from "@/components/setup-needed";

export const metadata = { title: "Explorar" };

const Page = () => (
  <>
    <PageIntro eyebrow="Explorar" title="Busca en el archivo público">
      <p>Consulta una ayuda, sigue la actividad de una entidad o busca por código BDNS.</p>
    </PageIntro>
    <ArchiveSearch />
    <section aria-labelledby="categorias" className="border-y border-line py-8">
      <h2 id="categorias" className="section-title mb-5">Explora por categoría</h2>
      <Categories />
    </section>
    <div className="mt-8 grid gap-5 md:grid-cols-2">
      {[
        { href: "/explorar/panel", title: "Panel de cifras", description: "Compara importes por año, territorio e instrumento.", icon: ChartColumn },
        { href: "/fuentes/concesiones", title: "BDNS reciente", description: "Consulta los registros más recientes por separado.", icon: Radio },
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
