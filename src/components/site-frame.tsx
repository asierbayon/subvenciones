import { ArrowRight, CodeXml } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { repositoryUrl } from "@/components/nav-items";
import { PrimaryNav, SearchForm } from "@/components/nav-links";
import { Button } from "@/components/ui/button";

const Wordmark = () => (
  <Link href="/" aria-label="PagasTú.es, inicio" className="inline-flex shrink-0 items-center gap-1.5 text-[26px] max-[370px]:text-[21px] leading-none font-black tracking-[-.075em] sm:text-[33px]">
    <Image src="/icon.svg" width={42} height={42} alt="" unoptimized className="size-9 max-[370px]:size-7 transition-transform hover:-rotate-12 sm:size-11" />
    <span>PagasTú<span className="text-flame">.es</span></span>
  </Link>
);

const Credits = () => (
  <footer className="mt-16 border-t-2 border-ink bg-subtle">
    <div className="mx-auto max-w-7xl px-5 py-9 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-6">
        <div>
          <Wordmark />
          <p className="mt-2 text-sm font-bold">Ellos gastan. Pagas tú.</p>
        </div>
        <nav className="flex flex-wrap gap-x-4 gap-y-3 text-sm font-semibold sm:gap-x-6" aria-label="Acerca de los datos">
          <Link className="hover:text-accent" href="/metodologia">Metodología</Link>
          <Link className="hover:text-accent" href="/fuentes">Fuentes</Link>
          <Link className="hover:text-accent" href="/calidad">Calidad de datos</Link>
        </nav>
        <nav aria-label="Código abierto" className="flex flex-wrap items-center gap-3 sm:gap-x-5">
          <Button asChild variant="outline" className="max-sm:px-3">
            <a href={repositoryUrl}><CodeXml size={18} aria-hidden="true" /> Código en GitHub</a>
          </Button>
          <Link prefetch={false} className="section-link" href="/contribuir">
            Cómo contribuir <ArrowRight size={17} aria-hidden="true" />
          </Link>
        </nav>
      </div>
      <div className="mt-6 border-y border-line py-5 text-sm leading-relaxed">
        <p>
          <strong>PagasTú.es es un proyecto independiente y de código abierto.</strong> Una concesión no acredita un pago
          y una alerta no demuestra una irregularidad. Contrasta los datos con los documentos oficiales.
        </p>
        <nav aria-label="Información legal" className="mt-3 flex flex-wrap gap-x-6 gap-y-2 font-bold text-accent underline-offset-4">
          <Link prefetch={false} className="hover:underline" href="/aviso-legal">Aviso legal</Link>
          <Link prefetch={false} className="hover:underline" href="/privacidad#cookies">Privacidad y cookies</Link>
          <Link prefetch={false} className="hover:underline" href="/aviso-legal#rectificaciones">Contacto y rectificaciones</Link>
        </nav>
      </div>
      <p className="mt-5 text-sm leading-relaxed text-muted">
        Datos de la{" "}
        <a className="underline underline-offset-4 hover:text-accent" href="https://www.infosubvenciones.es">
          Base de Datos Nacional de Subvenciones
        </a>
        {" "}recogidos en el{" "}
        <a className="underline underline-offset-4 hover:text-accent" href="https://github.com/asierbayon/bdns-dump">
          volcado de la API oficial
        </a>{" "}y en el archivo histórico de{" "}
        <a className="underline underline-offset-4 hover:text-accent" href="https://github.com/JaimeObregon/subvenciones">
          Jaime Obregón
        </a>. Basado en datos de la{" "}
        <a className="underline underline-offset-4 hover:text-accent" href="https://www.boe.es">
          Agencia Estatal Boletín Oficial del Estado
        </a>.
        {process.env.FARO_BUILD_SHA && <span className="ml-2 font-mono text-xs">Revisión {process.env.FARO_BUILD_SHA.slice(0, 8)}</span>}
      </p>
    </div>
  </footer>
);

export const SiteFrame = ({ children }: { children: React.ReactNode }) => (
  <div className="flex min-h-screen flex-col">
    <header className="sticky top-0 z-40 border-b-2 border-ink bg-paper">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-1 px-5 max-[370px]:px-3 sm:gap-3 sm:px-6 lg:h-20 lg:justify-between lg:gap-4 lg:px-8">
        <Wordmark />
        <PrimaryNav />
        <SearchForm />
      </div>
    </header>
    <main id="contenido" className="mx-auto w-full max-w-7xl flex-1 px-5 pt-8 sm:px-6 lg:px-8 lg:pt-12">
      {children}
    </main>
    <Credits />
  </div>
);
