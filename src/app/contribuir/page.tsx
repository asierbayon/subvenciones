import { ArrowRight, ArrowUpRight, FileSearch, GitPullRequest, MessageSquarePlus } from "lucide-react";
import Link from "next/link";
import { CopyLink } from "@/components/copy-link";
import { repositoryUrl } from "@/components/nav-items";
import { Button } from "@/components/ui/button";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata(
  "/contribuir",
  "Cómo contribuir al proyecto de código abierto",
  "Consulta el código de PagasTú.es en GitHub y descubre cómo revisar datos, proponer mejoras o enviar cambios.",
);

export default function ContributePage() {
  return (
    <>
      <header className="border-b-2 border-ink pb-8">
        <div className="flex items-center gap-3">
          <p className="eyebrow">Código abierto</p>
          <span className="grow border-t border-line-strong" />
          <CopyLink />
        </div>
        <h1 className="mt-6 font-poster text-[clamp(2.25rem,7vw,5.25rem)] leading-tight font-normal uppercase">
          Cómo contribuir
        </h1>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-6">
          <p className="max-w-2xl text-pretty sm:text-lg">
            En GitHub puedes ver cómo pasamos de los registros oficiales a las cifras y alertas de
            PagasTú.es. También puedes colaborar sin saber programar.
          </p>
          <Button asChild size="lg">
            <a href={repositoryUrl}>Ver código en GitHub <ArrowUpRight size={20} aria-hidden="true" /></a>
          </Button>
        </div>
      </header>

      <div className="grid divide-y divide-line lg:mt-9 lg:grid-cols-3 lg:divide-x lg:divide-y-0">
        <section className="flex flex-col items-start gap-4 py-7 lg:py-0 lg:pr-8">
          <FileSearch size={32} className="text-accent" aria-hidden="true" />
          <h2 className="text-2xl font-extrabold">Revisa una cifra</h2>
          <p className="leading-relaxed text-pretty text-muted">
            Compara el importe de una ficha con el de la resolución oficial. Si no coinciden, indícanos
            en privado qué cifra hay que revisar y enlaza la ficha y la resolución.
          </p>
          <Link href="/aviso-legal#rectificaciones" className="section-link mt-auto">
            Comunicar una discrepancia <ArrowRight size={17} aria-hidden="true" />
          </Link>
        </section>
        <section className="flex flex-col items-start gap-4 py-7 lg:px-8 lg:py-0">
          <MessageSquarePlus size={32} className="text-accent" aria-hidden="true" />
          <h2 className="text-2xl font-extrabold">Propón una mejora</h2>
          <p className="leading-relaxed text-pretty text-muted">
            ¿Te falta un filtro o falla el buscador? Cuéntanos qué querías hacer, qué pasos seguiste
            y qué resultado esperabas. Las incidencias de GitHub son públicas. Omite los datos personales.
          </p>
          <a href={`${repositoryUrl}/issues/new`} className="section-link mt-auto">
            Abrir una incidencia <ArrowUpRight size={17} aria-hidden="true" />
          </a>
        </section>
        <section className="flex flex-col items-start gap-4 pt-7 lg:pt-0 lg:pl-8">
          <GitPullRequest size={32} className="text-accent" aria-hidden="true" />
          <h2 className="text-2xl font-extrabold">Aporta código o textos</h2>
          <p className="leading-relaxed text-pretty text-muted">
            Revisa las <a href={`${repositoryUrl}/issues`} className="font-semibold text-accent underline underline-offset-4">incidencias abiertas</a>,
            haz un <em>fork</em> del repositorio y trabaja en una rama. Abre una <em>pull request</em> y
            explica qué has cambiado y cómo lo has probado.
          </p>
          <a href={`${repositoryUrl}#arranque`} className="section-link mt-auto">
            Cómo arrancar la web en local <ArrowUpRight size={17} aria-hidden="true" />
          </a>
        </section>
      </div>
    </>
  );
}
