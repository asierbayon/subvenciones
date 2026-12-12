import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { puertasLink } from "@/components/nav-items";
import { Button } from "@/components/ui/button";
import { guard } from "@/lib/db";
import { formatNumber } from "@/lib/format";
import { countPuertas } from "@/lib/puertas";

const PuertasImage = ({ small = false }: { small?: boolean }) => (
  <Image
    src="/pagastu/puertas-giratorias.webp"
    width={1080}
    height={720}
    sizes={small ? "(min-width: 640px) 144px, 80px" : "(min-width: 1152px) 440px, (min-width: 768px) 40vw, 80vw"}
    alt=""
    className={small
      ? "w-20 shrink-0 mix-blend-multiply transition-transform group-hover:-rotate-3 max-[365px]:w-16 sm:w-36"
      : "mx-auto w-4/5 max-w-xs mix-blend-multiply md:w-full md:max-w-[440px]"}
  />
);

export const PuertasSection = async () => {
  const total = await guard(countPuertas);
  if (total === "missing" || !total) return null;

  return (
    <section
      aria-labelledby="puertas-giratorias"
      className="grid items-center gap-5 border-b border-line pb-8 md:grid-cols-[40%_1fr] md:gap-9 lg:gap-14 lg:pt-4 lg:pb-12"
    >
      <PuertasImage />
      <div>
        <p className="eyebrow">Investigación</p>
        <h2 id="puertas-giratorias" className="mt-3 font-poster text-[clamp(2rem,5vw,4.25rem)] leading-tight font-normal uppercase">
          Puertas <span className="text-flame">giratorias</span>
        </h2>
        <p className="mt-3 max-w-xl leading-snug text-pretty lg:text-lg">
          Compara las fechas de los mandatos públicos con los nombramientos en empresas que recibieron ayudas o contratos públicos.
        </p>
        <p className="mt-2 text-sm text-muted">Un mismo nombre puede corresponder a personas distintas.</p>
        <Button asChild size="lg" className="group mt-5">
          <Link href={puertasLink.href}>
            Ver {formatNumber(total)} {total === 1 ? "coincidencia de nombre" : "coincidencias de nombre"}
            <ArrowRight size={19} className="transition-transform group-hover:translate-x-1" aria-hidden="true" />
          </Link>
        </Button>
      </div>
    </section>
  );
};

export const PuertasLink = async () => {
  const total = await guard(countPuertas);
  if (total === "missing" || !total) return null;

  return (
    <Link
      href={puertasLink.href}
      className="group flex items-center gap-3 rounded-xl border-2 border-ink bg-elev p-4 shadow-[4px_4px_0_var(--flame)] transition-colors hover:bg-highlight sm:gap-6 sm:px-6"
    >
      <PuertasImage small />
      <div>
        <h2 className="font-poster text-2xl leading-tight font-normal uppercase sm:text-4xl">
          Puertas <span className="text-flame">giratorias</span>
        </h2>
        <p className="mt-1 text-sm leading-snug text-pretty sm:text-base">
          <strong>{formatNumber(total)}</strong> {total === 1 ? "coincidencia de nombre" : "coincidencias de nombre"} por verificar entre cargos públicos y empresas.
        </p>
      </div>
      <ArrowRight className="ml-auto shrink-0 transition-transform group-hover:translate-x-1 max-[365px]:hidden" aria-hidden="true" />
    </Link>
  );
};
