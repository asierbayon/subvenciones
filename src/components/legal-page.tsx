import { ArrowDownRight } from "lucide-react";
import type { ReactNode } from "react";

const email = "bayonasier@gmail.com";

export const Contact = ({ subject }: { subject: string }) => (
  <a href={`mailto:${email}?subject=${encodeURIComponent("PagasTú · " + subject)}`}>{email}</a>
);

export const Operator = () => (
  <p>
    <strong>Asier Bayón del Prado</strong> es el titular de PagasTú.es y responsable del tratamiento
    de datos personales. Puedes escribirle a <Contact subject="Consulta" />.
  </p>
);

type Section = { id: string; title: string; content: ReactNode };

export function LegalPage({ title, intro, sections }: { title: string; intro: string; sections: Section[] }) {
  return (
    <article>
      <header className="border-b-2 border-ink pb-7">
        <div className="flex flex-wrap items-center gap-3">
          <p className="eyebrow">PagasTú.es</p>
          <span className="grow border-t border-line-strong" />
          <time dateTime="2026-12-12" className="text-sm text-muted">12 de diciembre de 2026</time>
        </div>
        <h1 className="mt-6 font-poster text-[clamp(2.5rem,7vw,5.25rem)] leading-tight font-normal uppercase">{title}</h1>
        <p className="mt-3 max-w-3xl text-pretty sm:text-lg">{intro}</p>
      </header>
      <div className="grid items-start gap-8 pt-7 lg:grid-cols-[1fr_3fr] lg:gap-14">
        <nav className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-bold lg:sticky lg:top-28 lg:grid lg:gap-4" aria-label="En esta página">
          {sections.map(({ id, title }) => (
            <a key={id} href={`#${id}`} className="flex items-center gap-2 hover:text-accent">
              <ArrowDownRight size={16} className="shrink-0 text-accent" aria-hidden="true" />
              {title}
            </a>
          ))}
        </nav>
        <div className="max-w-3xl min-w-0 divide-y divide-line leading-relaxed wrap-anywhere text-muted [&_a]:font-semibold [&_a]:text-accent [&_a]:underline [&_a]:underline-offset-4 [&_a:hover]:text-accent-strong [&_strong]:text-ink">
          {sections.map(({ id, title, content }) => (
            <section key={id} id={id} className="space-y-3 py-7 first:pt-0 last:pb-0">
              <h2 className="text-2xl font-extrabold text-ink">{title}</h2>
              {content}
            </section>
          ))}
        </div>
      </div>
    </article>
  );
}
