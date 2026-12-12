import Link from "next/link";
import { StatusScreen } from "@/components/status-screen";
import { Button } from "@/components/ui/button";
import { indicators, type Indicator } from "@/lib/indicators";
import { AlertTriangle, ChevronRight, Info } from "lucide-react";

export type MethodologyItem = {
  label: string;
  text: string;
};

type AlertBannerProps = {
  children: React.ReactNode;
  title?: string;
};

export const AlertBanner = ({ children, title = "Una pista exige comprobación" }: AlertBannerProps) => (
  <div
    className="mb-5 flex items-start gap-3 rounded-xl border border-terra-border bg-terra-soft px-4 py-3 text-sm"
    role="note"
  >
    <AlertTriangle aria-hidden="true" size={18} className="mt-0.5 shrink-0 text-terra" />
    <p>
      <strong className="text-terra">{title}. </strong>
      {children}
    </p>
  </div>
);

type IndicatorIntroProps = {
  title?: string;
  id: Indicator;
  children: React.ReactNode;
  note: string;
  methodology: MethodologyItem[];
};

export const IndicatorIntro = ({ id, title, children, note, methodology }: IndicatorIntroProps) => (
  <header className="mb-5">
    <h1 className="max-w-5xl text-[clamp(1.9rem,3.6vw,3rem)] leading-[1.08] font-[850] tracking-[-.05em] text-balance">
      {title ?? indicators[id].question}
    </h1>
    <p className="mt-3 max-w-4xl leading-relaxed text-pretty sm:text-lg">{children}</p>
    <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm leading-relaxed">
      <p className="flex items-start gap-2 text-muted">
        <Info aria-hidden="true" className="mt-0.5 shrink-0 text-accent" size={17} />
        {note}
      </p>
      <details className="group open:w-full">
        <summary className="inline-flex cursor-pointer list-none items-center gap-1 py-1 font-semibold text-accent hover:underline [&::-webkit-details-marker]:hidden">
          <ChevronRight aria-hidden="true" size={16} className="transition-transform group-open:rotate-90" />
          Cómo se calcula
        </summary>
        <dl className="mt-2 grid gap-4 rounded-lg border border-line bg-elev p-4 lg:grid-cols-3">
          {methodology.map((item) => (
            <div key={item.label}>
              <dt className="font-bold">{item.label}</dt>
              <dd className="mt-1 text-muted">{item.text}</dd>
            </div>
          ))}
        </dl>
      </details>
      <Link prefetch={false} href="/aviso-legal#rectificaciones" className="font-semibold text-accent underline-offset-4 hover:underline">
        Comunicar un error
      </Link>
    </div>
  </header>
);

export const IndicatorUnavailable = ({ id, children }: { id: Indicator; children: React.ReactNode }) => (
  <StatusScreen
    illustration="archive"
    eyebrow={indicators[id].label}
    title="Aún no hay datos para este indicador"
    actions={
      <Button asChild size="lg">
        <Link href="/alertas/detectores">Ver otros indicadores</Link>
      </Button>
    }
    details={
      <details className="border-t border-line pt-4 text-sm leading-relaxed wrap-anywhere text-muted">
        <summary className="mb-2 cursor-pointer font-semibold text-ink">Cómo preparar los datos en local</summary>
        {children}
      </details>
    }
  >
    {indicators[id].question} Para responder a esta pregunta necesitamos completar el cruce de datos.
  </StatusScreen>
);
