import Link from "next/link";
import { ArrowRight, BookOpen } from "lucide-react";
import { PageIntro } from "@/components/setup-needed";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata(
  "/metodologia",
  "Cómo analizamos las subvenciones públicas",
  "Conoce la metodología de PagasTú.es, qué cubren los registros y cómo comprobar los importes y las alertas en las fuentes originales.",
);

const principles = [
  {
    title: "Conceder y pagar son dos cosas distintas",
    body: "Contamos una vez cada identificador de origen. Dos registros con identificadores distintos pueden compartir datos sin ser copias. Separamos las subvenciones concedidas, las garantías nominales y los contratos. Ninguno de estos importes acredita por sí solo un pago.",
  },
  {
    title: "Tres pistas de la misma fuente siguen siendo una fuente",
    body: "Varios patrones extraídos de una misma fuente no aportan confirmación independiente. Comprueba los nombres compartidos, las fechas estimadas y la titularidad de las entidades en los documentos originales.",
  },
  {
    title: "Lo que queda fuera de la cuenta",
    body: "El archivo histórico y las consultas recientes cubren periodos y conjuntos de datos distintos. Si un registro no figura en una consulta parcial, aún puede existir en la fuente original.",
  },
  {
    title: "Calidad de los datos",
    body: "Revisa las coincidencias entre identificadores distintos, las diferencias entre observaciones de un mismo registro y los nombres de organismos que puedan resultar ambiguos.",
  },
  {
    title: "Revisión de muestras",
    body: "Para reproducir el análisis, agrupa las concesiones con y sin indicadores por detector, año e importe. La ausencia de una señal no descarta una irregularidad. Revisa los resultados, comprueba la cobertura y pondera cada grupo antes de sacar conclusiones.",
  },
];

const Page = () => (
  <>
    <PageIntro eyebrow="Metodología" title="La letra pequeña, en grande.">
      <p>La sátira es nuestra. Las cifras salen de registros públicos. Una coincidencia sirve para elegir qué expediente abrir, pero por sí sola no demuestra una irregularidad.</p>
    </PageIntro>
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-16">
      <ol className="divide-y divide-line border-y border-line">
        {principles.map(({ title, body }, index) => (
          <li key={title} className="flex gap-5 py-6 sm:gap-8">
            <span className="mt-1.5 font-mono text-sm text-accent" aria-hidden="true">0{index + 1}</span>
            <div>
              <h2 className="text-xl font-bold">{title}</h2>
              <p className="mt-2 leading-relaxed text-muted">{body}</p>
            </div>
          </li>
        ))}
      </ol>
      <aside className="rounded-xl bg-accent-soft p-6 lg:sticky lg:top-28">
        <BookOpen className="mb-5 text-accent" aria-hidden="true" />
        <h2 className="mb-3 text-xl font-bold">Compruébalo tú</h2>
        {[
          ["/fuentes", "Estado de las fuentes"],
          ["/calidad", "Calidad de datos"],
          ["/alertas/detectores", "Guía de indicadores"],
        ].map(([href, label]) => (
          <Link key={href} className="section-link w-full justify-between border-t border-accent-border py-3" href={href}>
            {label} <ArrowRight size={18} aria-hidden="true" />
          </Link>
        ))}
      </aside>
    </div>
  </>
);

export default Page;
