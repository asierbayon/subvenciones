import { ArrowRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { CopyLink } from "@/components/copy-link";
import { StatusScreen } from "@/components/status-screen";
import { Button } from "@/components/ui/button";

export const SetupNeeded = ({ section = "Datos locales" }: { section?: string }) => (
  <StatusScreen
    illustration="archive"
    eyebrow={section}
    title="Falta el índice de subvenciones"
    actions={
      <>
        <Button asChild size="lg"><Link href="/alertas/detectores">Ver indicadores</Link></Button>
        <Link className="section-link min-h-11" href="/metodologia">
          Cómo leer los datos <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </>
    }
    details={
      <details className="border-t border-line pt-4 text-sm">
        <summary className="cursor-pointer font-semibold">Cómo preparar el índice local</summary>
        <p className="mt-3 leading-relaxed text-muted">
          Descarga los CSV de Jaime Obregón y ejecuta este comando en la carpeta del proyecto para construir el índice SQLite y arrancar el servidor.
        </p>
        <pre className="mt-3 overflow-x-auto rounded-lg bg-ink px-4 py-3 text-paper"><code>pnpm data && pnpm dev</code></pre>
      </details>
    }
  >
    Para mostrar estos datos necesitamos una copia local del archivo de la BDNS.
    Mientras tanto, puedes consultar los indicadores y la metodología.
  </StatusScreen>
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

type EmptyStateProps = {
  title?: string;
  children: React.ReactNode;
  compact?: boolean;
  action?: React.ReactNode;
};

export function EmptyState({ title = "Sin resultados", children, compact, action }: EmptyStateProps) {
  return (
    <div className={compact
      ? "flex items-start gap-3 py-4 text-sm"
      : "clear-both flex flex-col items-center gap-5 rounded-xl border border-line bg-elev px-5 py-8 text-center sm:py-10"
    }>
      <Image
        src="/pagastu/empty.webp"
        alt=""
        width={400}
        height={300}
        unoptimized
        className={compact ? "mt-1 w-12 shrink-0 mix-blend-multiply" : "w-32 mix-blend-multiply sm:w-40"}
      />
      <div className="min-w-0 max-w-lg wrap-anywhere">
        <div role="status">
          <strong className={compact ? "font-bold" : "text-2xl leading-tight font-extrabold tracking-tight text-balance"}>
            {title}
          </strong>
          <div className="mt-1.5 leading-relaxed text-pretty text-muted">{children}</div>
        </div>
        {action && <div className="mt-3 font-bold text-accent underline underline-offset-4">{action}</div>}
      </div>
    </div>
  );
}
