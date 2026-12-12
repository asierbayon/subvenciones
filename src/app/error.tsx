"use client";

import { ArrowRight, RotateCw } from "lucide-react";
import { StatusScreen } from "@/components/status-screen";
import { Button } from "@/components/ui/button";

export default function ErrorView({ retry }: { retry: () => void }) {
  return (
    <StatusScreen
      illustration="error"
      eyebrow="PagasTú.es · Error de carga"
      title="Se nos ha atascado el papel."
      actions={
        <>
          <Button type="button" size="lg" onClick={() => retry()}>
            <RotateCw size={19} aria-hidden="true" /> Reintentar
          </Button>
          {/* Force a fresh document even when the root layout failed. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/" className="section-link min-h-11">
            Volver a portada <ArrowRight size={17} aria-hidden="true" />
          </a>
        </>
      }
    >
      <p role="alert">
        No hemos podido cargar esta página. Vuelve a intentarlo ahora o, si el problema continúa, dentro de unos minutos.
      </p>
    </StatusScreen>
  );
}
