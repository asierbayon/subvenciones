import Link from "next/link";
import { ArrowRight } from "lucide-react";

export function PublicidadLink() {
  return (
    <Link href="/explorar/publicidad" className="group my-7 flex items-center gap-4 rounded-lg border border-ink bg-elev p-5 shadow-[3px_3px_0_var(--flame)] hover:bg-highlight">
      <div>
        <p className="eyebrow">Publicidad institucional · Madrid</p>
        <h2 className="mt-2 text-xl font-extrabold group-hover:underline">Cambió la alcaldía. ¿Qué medios ganaron o perdieron cuota?</h2>
        <p className="mt-1 text-sm text-muted">Compara la inversión en internet, radio y prensa antes y después de 2019.</p>
      </div>
      <ArrowRight aria-hidden="true" size={22} className="ml-auto shrink-0" />
    </Link>
  );
}
