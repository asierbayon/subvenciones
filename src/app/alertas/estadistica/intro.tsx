import Link from "next/link";
import { ChartNoAxesColumnDecreasing, ChevronDown, Coins, TrendingUp } from "lucide-react";
import { alertQuery, type AlertFilters, type StatisticKind } from "@/lib/alerts";
import { formatNumber } from "@/lib/format";

const views = [
  { id: "atipico", label: "Ayudas muy altas", icon: TrendingUp },
  { id: "redondo", label: "Cifras redondas", icon: Coins },
  { id: "benford", label: "Primer dígito", icon: ChartNoAxesColumnDecreasing },
] as const;

const copy = {
  atipico: {
    question: "¿Qué ayudas se salen de",
    accent: "lo habitual?",
    summary: "Comparamos cada ayuda con la mediana de las que el mismo organismo concede al mismo tipo de beneficiario. La mitad de esas ayudas no supera la mediana.",
    method: "Usamos grupos de al menos 40 ayudas de importe positivo. Calculamos la media y la desviación típica de sus logaritmos y descartamos grupos con una varianza de 0,02 o menos.",
    cutoff: "El logaritmo del importe supera la media del grupo en al menos 3,5 desviaciones típicas. Mostramos hasta 4.000 ayudas, empezando por las más alejadas de la media.",
  },
  redondo: {
    question: "¿Dónde abundan las",
    accent: "cifras redondas?",
    summary: "Contamos las ayudas de 1.000 €, 2.000 €, 3.000 € y otros múltiplos de mil. Comparamos su frecuencia en cada organismo con la del conjunto.",
    method: "Contamos ayudas de al menos 1.000 €. Dividimos el número de múltiplos exactos de mil entre el total de ayudas de la muestra. La proporción global incluye también a los organismos pequeños.",
    cutoff: "Exigimos al menos 80 ayudas de 1.000 € o más por organismo. Su porcentaje de cifras redondas debe superar al del conjunto en más de 20 puntos porcentuales.",
  },
  benford: {
    question: "¿Con qué cifra empiezan",
    accent: "los importes?",
    summary: "Tanto 1.200 € como 15.000 € empiezan por 1. Comparamos la frecuencia de cada primer dígito con la que predice la ley de Benford.",
    method: "Para los dígitos del 1 al 9 calculamos la diferencia absoluta entre el porcentaje observado y el previsto. La media de las nueve diferencias se expresa en puntos porcentuales.",
    cutoff: "La diferencia media debe superar los 3 puntos. Exigimos al menos 500 ayudas de 1 € o más y que el importe mayor sea al menos 100 veces el menor.",
  },
};

function ExpectedDigits() {
  return (
    <figure className="mt-4 max-w-sm md:absolute md:top-6 md:right-0 md:mt-0 md:w-[27%]">
      <figcaption className="mb-1 text-xs font-bold">Primer dígito previsto por Benford</figcaption>
      <ol className="flex items-end gap-0.5 text-center text-xs tabular-nums">
        {Array.from({ length: 9 }, (_, index) => {
          const digit = index + 1;
          const rate = Math.log10(1 + 1 / digit);
          return (
            <li key={digit} className="min-w-0 flex-1">
              <span className="text-[10px] whitespace-nowrap text-muted md:max-lg:text-[9px]">{Math.round(rate * 100)} %</span>
              <span aria-hidden className="mx-auto block w-4/5 bg-flame" style={{ height: `${rate * 270}px` }} />
              <span className="block border-t border-ink pt-1 font-bold">{digit}</span>
            </li>
          );
        })}
      </ol>
      <p className="mt-1 text-[11px] text-muted">Porcentajes teóricos redondeados</p>
    </figure>
  );
}

export function StatisticsIntro({ filters, kind, counts }: {
  filters: AlertFilters; kind: StatisticKind; counts: Record<StatisticKind, number>;
}) {
  const text = copy[kind];
  return (
    <>
      <header className="relative border-t border-line-strong pt-6">
        <div className={kind === "benford" ? "md:pr-[30%]" : "md:pr-[21%]"}>
          <h1 className="font-poster text-[clamp(2rem,4.2vw,4rem)] leading-[1.12] tracking-tight text-balance uppercase">
            {text.question} <span className="text-accent">{text.accent}</span>
          </h1>
          <p className="mt-3 max-w-3xl leading-snug text-pretty sm:text-lg">{text.summary}</p>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted">
            Las ayudas de cuantía fija pueden explicar estas diferencias. El indicador por sí solo no demuestra una irregularidad.
          </p>
        </div>
        {kind === "benford" ? <ExpectedDigits /> : (
          <div aria-hidden className="absolute top-1 right-[1%] hidden aspect-square w-1/5 max-w-56 bg-[url('/pagastu/archivo.webp')] bg-size-[200%] bg-bottom-left bg-no-repeat mix-blend-multiply md:block" />
        )}
        <details className="group mt-2 text-sm">
          <summary className="inline-flex min-h-9 cursor-pointer list-none items-center gap-2 font-bold text-accent hover:underline [&::-webkit-details-marker]:hidden">
            Cómo se calcula <ChevronDown aria-hidden size={16} className="group-open:rotate-180" />
          </summary>
          <dl className="mt-2 grid gap-5 rounded-lg border border-line bg-elev p-5 leading-relaxed md:grid-cols-3">
            <div><dt className="font-extrabold">Qué comparamos</dt><dd className="mt-1 text-muted">{text.method}</dd></div>
            <div><dt className="font-extrabold">Qué mostramos</dt><dd className="mt-1 text-muted">{text.cutoff}</dd></div>
            <div>
              <dt className="font-extrabold">Qué ayudas se incluyen</dt>
              <dd className="mt-1 text-muted">Solo subvenciones dinerarias. Excluimos los NIF que empiezan por P, Q, S, R o G. Los filtros acotan los resultados sin recalcular las referencias.</dd>
            </div>
          </dl>
        </details>
      </header>
      <nav aria-label="Tipo de señal estadística" className="my-5 grid grid-cols-3 divide-x divide-ink overflow-hidden rounded-lg border border-ink bg-elev">
        {views.map(({ id, label, icon: Icon }) => {
          const n = counts[id];
          const unit = id === "atipico" ? (n === 1 ? "ayuda" : "ayudas") : (n === 1 ? "organismo" : "organismos");
          return (
            <Link key={id} prefetch={false}
              href={`/alertas/estadistica${alertQuery(filters, { tipo: id, page: 1, pagina: 1 })}`}
              aria-current={id === kind ? "page" : undefined}
              className="group flex flex-col items-center justify-between gap-1.5 px-1 py-3 text-center text-xs font-bold hover:bg-highlight aria-[current=page]:bg-ink aria-[current=page]:text-paper focus-visible:-outline-offset-4 sm:text-base lg:flex-row lg:justify-center lg:gap-3 lg:py-4">
              <Icon size={18} aria-hidden className="hidden text-accent group-aria-[current=page]:text-flame lg:block" />
              <span className="my-auto text-balance">{label}</span>
              <span className="rounded-xl bg-subtle px-1.5 py-0.5 text-xs sm:rounded-full sm:px-2 tabular-nums group-aria-[current=page]:bg-flame group-aria-[current=page]:text-ink">
                {formatNumber(n)} <span className="max-sm:block max-sm:text-[10px]">{unit}</span>
              </span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
