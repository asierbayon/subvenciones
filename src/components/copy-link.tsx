"use client";

import { Check, Link2 } from "lucide-react";
import { useEffect, useState } from "react";

export const CopyLink = () => {
  const [status, setStatus] = useState<"idle" | "copied" | "error">("idle");

  useEffect(() => {
    if (status === "idle") return;
    const timer = window.setTimeout(() => setStatus("idle"), 3500);
    return () => window.clearTimeout(timer);
  }, [status]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setStatus("copied");
    } catch {
      setStatus("error");
    }
  };

  const Icon = status === "copied" ? Check : Link2;
  return (
    <button type="button" onClick={copy} className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold hover:text-accent sm:text-sm">
      <Icon aria-hidden="true" size={16} />
      <span aria-live="polite">
        {status === "copied" ? "¡Enlace copiado!" : status === "error" ? "Copia la URL del navegador" : "Copiar enlace"}
      </span>
    </button>
  );
};
