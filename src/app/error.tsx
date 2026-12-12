"use client";

import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

const ErrorView = ({ reset }: { error: Error; reset: () => void }) => (
  <section className="mx-auto my-10 max-w-lg rounded-xl border border-terra-border bg-elev p-6 shadow-xs">
    <div className="flex items-start gap-4">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-terra-soft text-terra">
        <AlertCircle aria-hidden="true" size={20} />
      </span>
      <div>
        <h1 className="font-display text-lg font-bold text-ink">Se nos ha atascado la consulta.</h1>
        <p className="mt-1.5 text-sm leading-relaxed text-muted">
          No hemos podido leer el índice de datos. Vuelve a intentarlo o recarga la página si acabas de reconstruir el archivo.
        </p>
        <Button type="button" onClick={reset} className="mt-4">
          Reintentar
        </Button>
      </div>
    </div>
  </section>
);

export default ErrorView;
