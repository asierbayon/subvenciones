import Link from "next/link";
import { StatusScreen } from "@/components/status-screen";
import { Button } from "@/components/ui/button";

export const AuthorityPending = ({ section }: { section: "Organismos" | "Territorios" }) => (
  <StatusScreen
    illustration="archive"
    eyebrow={section}
    title="Estadísticas pendientes"
    actions={<Button asChild size="lg"><Link href="/convocatorias">Ver convocatorias</Link></Button>}
  >
    Aún no hemos agrupado los datos por organismo en esta edición del archivo.
    Puedes buscar por el nombre del organismo en las convocatorias.
  </StatusScreen>
);
