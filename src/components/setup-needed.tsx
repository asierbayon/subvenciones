import { CopyLink } from "@/components/copy-link";
import Link from "next/link";
import { ArrowRight, Database, Info } from "lucide-react";

export const SetupNeeded = ({ section = "Datos locales" }: { section?: string }) => (
  <section className="mx-auto my-5 max-w-2xl overflow-hidden rounded-2xl border border-line bg-elev sm:my-10">
    <div className="flex items-center gap-3 border-b border-accent-border bg-accent-soft px-6 py-4 font-semibold text-accent sm:px-8">
      <Database size={20} aria-hidden="true" />
      {section}
    </div>
    <div className="p-6 sm:p-8">
      <h1 className="section-title">Falta el índice de subvenciones</h1>
      <p className="mt-3 leading-relaxed text-muted">
        PagasTú.es necesita una copia local del archivo de la BDNS para mostrar estos datos.
        Mientras se prepara, puedes consultar los indicadores y la metodología.
      </p>
      <div className="my-6 flex flex-wrap gap-x-6 gap-y-3">
        <Link className="section-link" href="/alertas/detectores">Ver indicadores <ArrowRight size={16} aria-hidden="true" /></Link>
        <Link className="section-link" href="/metodologia">Cómo leer los datos <ArrowRight size={16} aria-hidden="true" /></Link>
      </div>
      <details className="border-t border-line pt-5 text-sm">
        <summary className="cursor-pointer font-semibold">Cómo preparar el índice local</summary>
        <p className="mt-3 leading-relaxed text-muted">
          Desde la carpeta del proyecto, descarga los CSV de Jaime Obregón, construye el índice SQLite y arranca el servidor.
        </p>
        <pre className="mt-3 overflow-x-auto rounded-lg bg-ink px-4 py-3 text-paper"><code>pnpm data && pnpm dev</code></pre>
      </details>
    </div>
  </section>
);

export const PageIntro = ({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string;
  title: string;
  children?: React.ReactNode;
}) => (
  <header className="mb-8 min-w-0">
    <div className="flex flex-wrap items-center gap-3">
      <p className="eyebrow wrap-anywhere">{eyebrow}</p>
      <span className="grow border-t border-line-strong" />
      <CopyLink />
    </div>
    <h1 className="mt-4 max-w-5xl text-[clamp(2rem,4.3vw,3.6rem)] leading-[1.04] font-[850] tracking-[-.055em] text-balance">
      {title}
    </h1>
    {children ? (
      <div className="mt-3 max-w-3xl space-y-2 text-[15px] leading-relaxed text-pretty text-muted sm:text-[17px]">
        {children}
      </div>
    ) : null}
  </header>
);

export const EmptyState = ({ children }: { children: React.ReactNode }) => (
  <p className="flex flex-col items-center gap-3 rounded-xl border border-line bg-elev px-6 py-10 text-center text-muted">
    <Info className="text-accent" size={22} aria-hidden="true" />
    {children}
  </p>
);
