import { ArrowRight, Search } from "lucide-react";
import Link from "next/link";
import { StatusScreen } from "@/components/status-screen";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Página no encontrada" };

export default function NotFound() {
  return (
    <StatusScreen
      illustration="missing"
      eyebrow="Error 404 · Página no encontrada"
      title="Aquí falta un papel."
      actions={
        <>
          <Button asChild size="lg">
            <Link href="/buscar"><Search size={19} aria-hidden="true" /> Buscar en el archivo</Link>
          </Button>
          <Link href="/" className="section-link min-h-11">
            Volver a portada <ArrowRight size={17} aria-hidden="true" />
          </Link>
        </>
      }
    >
      No encontramos la página que buscas. Puede que el enlace esté incompleto o que el registro quede fuera del archivo.
    </StatusScreen>
  );
}
