import { Suspense } from "react";
import { Kpi } from "@/components/facts";
import { callBudget } from "@/lib/call-budget";
import { formatDate, formatEuroExact } from "@/lib/format";

type Props = { id: number; code: string; variant: "detail" | "primary" | "secondary" };

async function VerifiedBudget({ id, code, variant }: Props) {
  const budget = await callBudget(id, code, variant !== "secondary");
  const value = budget?.cents == null ? null : formatEuroExact(budget.cents / 100);
  const date = budget && formatDate(budget.checked.slice(0, 10));
  const status = budget ? "Sin cifra en la ficha BDNS" : "Presupuesto sin verificar";
  if (variant === "detail") {
    return <Kpi label="Presupuesto oficial" value={value ?? "—"}
      hint={value ? `Dotación de la convocatoria · BDNS, ${date}` : status} />;
  }
  if (variant === "secondary") {
    return value && <span className="mt-1 block text-xs font-medium tracking-normal text-muted">
      Presupuesto BDNS · {value} · {date}
    </span>;
  }
  if (!value) return <span className="text-base font-semibold text-muted">{status}</span>;
  return <span className="block">
    <span className="block font-mono text-xs font-bold tracking-normal text-accent uppercase">Presupuesto BDNS · {date}</span>
    <span className="block font-poster text-[clamp(1.65rem,3vw,2.4rem)] leading-tight font-normal tracking-tight wrap-anywhere">{value}</span>
  </span>;
}

export function CallBudget(props: Props) {
  const fallback = props.variant === "detail"
    ? <Kpi label="Presupuesto oficial" value="—" hint="Consultando la BDNS…" />
    : props.variant === "primary" ? <span className="text-base text-muted">Consultando presupuesto…</span> : null;
  return <Suspense fallback={fallback}><VerifiedBudget {...props} /></Suspense>;
}
