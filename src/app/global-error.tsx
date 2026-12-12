"use client";

import "@fontsource-variable/archivo";
import "@fontsource/anton/latin.css";
import "./globals.css";
import ErrorView from "./error";

export default function GlobalError({ retry }: { retry: () => void }) {
  return (
    <html lang="es">
      <body className="bg-paper text-ink antialiased">
        <title>Error de carga · PagasTú.es</title>
        <main className="mx-auto grid min-h-svh max-w-7xl items-center px-5 py-8 sm:px-8">
          <ErrorView retry={retry} />
        </main>
      </body>
    </html>
  );
}
