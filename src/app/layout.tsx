import type { Metadata } from "next";
import "@fontsource-variable/dm-sans";
import { Providers } from "@/components/providers";
import { SiteFrame } from "@/components/site-frame";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Rastro · Observatorio de subvenciones públicas",
    template: "%s · Rastro",
  },
  description:
    "Explora convocatorias, concesiones y beneficiarios de la Base de Datos Nacional de Subvenciones a partir del volcado abierto de Jaime Obregón.",
};

const RootLayout = ({ children }: { children: React.ReactNode }) => (
  <html
    lang="es"
    className="h-full"
    suppressHydrationWarning
  >
    <body className="min-h-full bg-paper text-ink antialiased">
      <Providers>
        <a
          href="#contenido"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-accent focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-accent-ink focus:shadow-lg focus:outline-none"
        >
          Saltar al contenido
        </a>
        <SiteFrame>{children}</SiteFrame>
      </Providers>
    </body>
  </html>
);

export default RootLayout;
