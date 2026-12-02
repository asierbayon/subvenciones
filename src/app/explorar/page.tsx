import Link from "next/link";
import { ArrowRight, BarChart3, Building2, FileSearch, Files, Landmark, Radio, Search } from "lucide-react";
import { PageIntro } from "@/components/setup-needed";

const items = [
  { href: "/explorar/panel", title: "Panel de cifras", description: "Importes y tendencias por año, territorio e instrumento.", icon: BarChart3 },
  { href: "/buscar", title: "Buscar", description: "Encuentra una entidad, un NIF o una convocatoria.", icon: Search },
  { href: "/concesiones", title: "Concesiones", description: "Consulta y filtra las ayudas concedidas.", icon: Files },
  { href: "/convocatorias", title: "Convocatorias", description: "Programas de ayudas y sus documentos.", icon: FileSearch },
  { href: "/beneficiarios", title: "Beneficiarios", description: "Quién recibe las ayudas y de qué organismos.", icon: Building2 },
  { href: "/organismos", title: "Organismos", description: "Explora las administraciones que conceden ayudas.", icon: Landmark },
  { href: "/fuentes/concesiones", title: "BDNS reciente", description: "Últimos registros consultados, separados del histórico.", icon: Radio },
];

const Page = () => <>
  <PageIntro eyebrow="Explorar" title="Busca en los datos públicos">
    <p>De las cifras generales al detalle de cada ayuda.</p>
  </PageIntro>
  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
    {items.map(({ href, title, description, icon: Icon }) => <Link
      href={href} key={href}
      className="group flex flex-col rounded-xl border border-line bg-elev p-5 transition-colors hover:border-accent/50 hover:bg-accent-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
    >
      <div className="mb-5 flex items-center justify-between">
        <span className="flex size-11 items-center justify-center rounded-xl bg-accent-soft text-accent"><Icon aria-hidden="true" size={22} /></span>
        <ArrowRight aria-hidden="true" size={18} className="text-muted transition-transform group-hover:translate-x-1 group-hover:text-accent" />
      </div>
      <h2 className="font-display text-lg font-bold group-hover:text-accent">{title}</h2>
      <p className="mt-1 text-sm leading-relaxed text-muted">{description}</p>
    </Link>)}
  </div>
</>;
export default Page;
