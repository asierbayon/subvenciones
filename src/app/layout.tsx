import type { Metadata } from "next";
import Script from "next/script";
import "@fontsource-variable/archivo";
import "@fontsource/anton/latin.css";
import { SiteFrame } from "@/components/site-frame";
import "./globals.css";

const umamiWebsiteId =
  process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID?.trim() ?? "68432ed1-a506-4f3c-8c54-b8da7e0b4f4d";

export const metadata: Metadata = {
  metadataBase: process.env.NODE_ENV === "production"
    ? new URL(process.env.SITE_URL || "https://pagastu.es")
    : undefined,
  applicationName: "PagasTú.es",
  title: {
    default: "PagasTú.es · Ellos gastan. Pagas tú.",
    template: "%s · PagasTú.es",
  },
  description:
    "Investiga el gasto público en España. Consulta quién concede las subvenciones, a qué entidades y por cuánto. Cruza los datos con contratos y registros públicos.",
};

const RootLayout = ({ children }: { children: React.ReactNode }) => (
  <html lang="es" className="h-full">
    <body className="min-h-full bg-paper text-ink antialiased">
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-accent focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-accent-ink focus:shadow-lg focus:outline-none"
      >
        Saltar al contenido
      </a>
      <SiteFrame>{children}</SiteFrame>
      {process.env.NODE_ENV === "production" && umamiWebsiteId && (
        <Script
          src="https://cloud.umami.is/script.js"
          data-website-id={umamiWebsiteId}
          data-domains="pagastu.es,www.pagastu.es"
          data-exclude-search="true"
          data-exclude-hash="true"
          data-do-not-track="true"
        />
      )}
    </body>
  </html>
);

export default RootLayout;
