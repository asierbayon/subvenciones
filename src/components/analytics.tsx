"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { analyticsKey, analyticsPreference, pageView } from "@/lib/analytics";
import { Button } from "@/components/ui/button";

const changeEvent = "pagastu:analytics";

function preference() {
  if (["1", "yes"].includes(navigator.doNotTrack ?? "")) return "dnt";
  try {
    return analyticsPreference(localStorage.getItem(analyticsKey));
  } catch {
    return "unavailable";
  }
}

function subscribe(refresh: () => void) {
  window.addEventListener(changeEvent, refresh);
  window.addEventListener("storage", refresh);
  window.addEventListener("pageshow", refresh);
  return () => {
    window.removeEventListener(changeEvent, refresh);
    window.removeEventListener("storage", refresh);
    window.removeEventListener("pageshow", refresh);
  };
}

export function Analytics({ website }: { website: string }) {
  useEffect(() => {
    const { hostname } = window.location;
    if (!["pagastu.es", "www.pagastu.es"].includes(hostname)) return;

    function load() {
      if (preference() !== "on" || document.getElementById("pagastu-umami")) return;

      // Umami keeps history listeners after loading. Recheck consent before every
      // send, including after expiry or withdrawal in another tab.
      Object.assign(window, {
        pagastuBeforeSend: (type: string) =>
          type === "event" && preference() === "on" && pageView(location.pathname, website, hostname),
      });
      const script = document.createElement("script");
      script.id = "pagastu-umami";
      script.src = "https://cloud.umami.is/script.js";
      script.referrerPolicy = "no-referrer";
      script.dataset.websiteId = website;
      script.dataset.beforeSend = "pagastuBeforeSend";
      script.dataset.doNotTrack = "true";
      script.dataset.excludeSearch = "true";
      script.dataset.excludeHash = "true";
      document.head.append(script);
    }

    load();
    return subscribe(load);
  }, [website]);
  return null;
}

function useAnalyticsChoice() {
  const status = useSyncExternalStore(subscribe, preference, () => null);
  const [error, setError] = useState(false);

  function choose(allow: boolean) {
    try {
      localStorage.setItem(analyticsKey, allow ? String(Date.now()) : `off:${Date.now()}`);
      setError(false);
      window.dispatchEvent(new Event(changeEvent));
    } catch {
      setError(true);
    }
  }
  return { status, error, choose };
}

function Choices({ choose }: { choose: (allow: boolean) => void }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <Button type="button" size="lg" variant="outline" onClick={() => choose(false)}>Rechazar</Button>
      <Button type="button" size="lg" variant="outline" onClick={() => choose(true)}>Aceptar</Button>
    </div>
  );
}

export function CookieBanner() {
  const { status, error, choose } = useAnalyticsChoice();
  const pathname = usePathname();
  const [dismissed, setDismissed] = useState(false);
  if (dismissed || status !== "unset" || pathname === "/privacidad") return null;

  return (
    <aside aria-labelledby="cookies-title" className="fixed inset-x-3 bottom-[max(1rem,env(safe-area-inset-bottom))] z-50 mx-auto max-h-[80dvh] max-w-5xl overflow-auto rounded-xl border-2 border-ink bg-elev text-ink shadow-[4px_4px_0_var(--ink)] sm:inset-x-6 sm:bottom-6">
      <div className="grid grid-cols-[4.75rem_1fr] items-center gap-x-3 gap-y-3 p-4 sm:grid-cols-[7rem_1fr] sm:gap-x-5 sm:p-5 lg:grid-cols-[8rem_1fr_auto] lg:pr-7">
        <Image src="/pagastu/tapon.svg" alt="" width={160} height={138} unoptimized
          className="w-full self-end sm:row-span-2 sm:-mb-5 lg:row-span-1" />
        <div className="contents sm:block">
          <h2 id="cookies-title" className="text-[1.35rem] leading-[1.08] font-black tracking-tight text-balance sm:text-2xl">
            Gracias por el tapón, Bruselas.
          </h2>
          <p className="col-span-2 text-sm leading-snug text-pretty sm:mt-1.5 sm:text-[15px]">
            Aquí sí puedes elegir. ¿Nos dejas contar visitas por sección con Umami? Sin cookies de seguimiento.{" "}
            <Link href="/privacidad#cookies" className="font-bold whitespace-nowrap text-accent underline underline-offset-2">Privacidad y cookies</Link>
          </p>
        </div>
        <div className="col-span-2 sm:col-span-1 sm:justify-self-start">
          {error ? (
            <div className="max-w-xs space-y-2 text-sm">
              <p role="alert">No pudimos guardar tu elección. La analítica sigue desactivada.</p>
              <Button type="button" variant="outline" onClick={() => setDismissed(true)}>Cerrar</Button>
            </div>
          ) : <Choices choose={choose} />}
        </div>
      </div>
    </aside>
  );
}

export function AnalyticsChoice() {
  const { status, error, choose } = useAnalyticsChoice();
  const enabled = status === "on";

  return (
    <div className="space-y-3 border-l-4 border-flame bg-subtle p-5">
      <p role="status">
        <strong>Analítica {enabled ? "activada" : "desactivada"}.</strong>{" "}
        {status === "dnt" ? "Respetamos la señal «No rastrear» de tu navegador."
          : status === "unavailable" ? "Este navegador bloquea el almacenamiento local."
          : "Puedes cambiar de opinión aquí en cualquier momento."}
      </p>
      {status === "unset" ? <div className="flex"><Choices choose={choose} /></div> : status === "off" || enabled ? (
        <div className="flex flex-wrap gap-3">
          <Button type="button" variant="outline" onClick={() => choose(!enabled)}>
            {enabled ? "Retirar consentimiento" : "Activar analítica"}
          </Button>
        </div>
      ) : null}
      {error && <p role="alert">No se pudo cambiar tu preferencia. Revisa los permisos de almacenamiento del navegador.</p>}
      <noscript>Sin JavaScript no se carga la analítica.</noscript>
    </div>
  );
}
