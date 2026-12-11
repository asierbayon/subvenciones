import Image from "next/image";
import Link from "next/link";
import { PrimaryNav, SearchForm } from "@/components/nav-links";
import { ThemeToggle } from "@/components/theme-toggle";

const Wordmark = () => (
  <Link href="/" aria-label="Rastro, inicio" className="inline-flex shrink-0 items-center gap-1.5 text-[29px] leading-none font-[850] tracking-[-0.065em] sm:text-[34px]">
    <Image src="/icon.svg" width={42} height={42} alt="" unoptimized className="size-8 sm:size-10 dark:brightness-150" />
    Rastro
  </Link>
);

const Credits = () => (
  <footer className="mt-16 border-t border-line">
    <div className="mx-auto max-w-7xl px-5 py-9 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-6">
        <Wordmark />
        <nav className="flex flex-wrap gap-x-6 gap-y-3 text-sm font-semibold" aria-label="Acerca de los datos">
          <Link className="hover:text-accent" href="/metodologia">Metodología</Link>
          <Link className="hover:text-accent" href="/fuentes">Fuentes</Link>
          <Link className="hover:text-accent" href="/calidad">Calidad de datos</Link>
        </nav>
      </div>
      <p className="mt-5 text-sm leading-relaxed text-muted">
        Datos de la{" "}
        <a className="underline underline-offset-4 hover:text-accent" href="https://www.infosubvenciones.es">
          Base de Datos Nacional de Subvenciones
        </a>
        {" "}a partir del archivo abierto de{" "}
        <a className="underline underline-offset-4 hover:text-accent" href="https://github.com/JaimeObregon/subvenciones">
          Jaime Obregón
        </a>.
        {process.env.FARO_BUILD_SHA && <span className="ml-2 font-mono text-xs">Revisión {process.env.FARO_BUILD_SHA.slice(0, 8)}</span>}
      </p>
    </div>
  </footer>
);

export const SiteFrame = ({ children }: { children: React.ReactNode }) => (
  <div className="flex min-h-screen flex-col">
    <header className="sticky top-0 z-40 border-b border-line bg-paper/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-1 px-5 sm:gap-3 sm:px-6 lg:h-20 lg:gap-7 lg:px-8 xl:gap-14">
        <Wordmark />
        <PrimaryNav />
        <div className="ml-auto flex min-w-0 items-center gap-1 sm:gap-3">
          <SearchForm />
          <ThemeToggle />
        </div>
      </div>
    </header>
    <main id="contenido" className="mx-auto w-full max-w-7xl flex-1 px-5 pt-8 sm:px-6 lg:px-8 lg:pt-12">
      {children}
    </main>
    <Credits />
  </div>
);
