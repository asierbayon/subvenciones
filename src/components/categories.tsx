import { ArrowUpRight } from "lucide-react";
import Link from "next/link";

const categories = [
  { path: "concesiones", name: "Concesiones", detail: "¿Cuánto y cuándo?" },
  { path: "convocatorias", name: "Convocatorias", detail: "¿Con qué condiciones?" },
  { path: "beneficiarios", name: "Beneficiarios", detail: "¿A quién le toca?" },
  { path: "organismos", name: "Organismos", detail: "¿Quién reparte?" },
];

export const Categories = () => (
  <ul className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
    {categories.map(({ path, name, detail }) => (
      <li key={path}>
        <Link href={`/${path}`} className="category group" data-category={path}>
          <div className="flex items-center justify-between gap-1">
            <h3 className="text-[clamp(1rem,4.2vw,1.45rem)] leading-tight font-extrabold tracking-[-.045em]">{name}</h3>
            <ArrowUpRight aria-hidden="true" size={21} className="size-4 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 sm:size-5" />
          </div>
          <p className="mt-1 text-[13px] leading-snug text-ink/75 sm:text-[15px]">{detail}</p>
        </Link>
      </li>
    ))}
  </ul>
);
