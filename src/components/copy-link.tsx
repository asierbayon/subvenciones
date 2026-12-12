"use client";

import { Check, Link2 } from "lucide-react";
import { useEffect, useState } from "react";

export const CopyLink = ({ href, label = "Copiar enlace" }: { href?: string; label?: string }) => {
  const [status, setStatus] = useState<"idle" | "copied" | "error">("idle");

  useEffect(() => {
    if (status === "idle") return;
    const timer = window.setTimeout(() => setStatus("idle"), 3500);
    return () => window.clearTimeout(timer);
  }, [status]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(href ? new URL(href, window.location.href).href : window.location.href);
      setStatus("copied");
    } catch {
      setStatus("error");
    }
  };

  const error = href ? "No se pudo copiar" : "Copia la URL del navegador";
  const message = status === "copied" ? "¡Enlace copiado!" : status === "error" ? error : label;
  const Icon = status === "copied" ? Check : Link2;
  return (
    <button type="button" onClick={copy} title={message} className="relative inline-flex min-h-6 min-w-6 justify-center cursor-pointer items-center gap-1.5 text-xs font-bold hover:text-accent sm:text-sm">
      <Icon aria-hidden="true" size={16} />
      <span aria-live="polite" className={href ? status === "idle" ? "sr-only" : "absolute right-0 bottom-full rounded bg-ink px-2 py-1 text-xs whitespace-nowrap text-paper" : undefined}>
        {message}
      </span>
    </button>
  );
};
