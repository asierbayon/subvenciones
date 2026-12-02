import Link from "next/link";
import { PageIntro } from "@/components/setup-needed";
const items=[
  ["/explorar/panel","Panel de cifras","Explora las cifras por año, territorio y tipo de instrumento."],
  ["/buscar","Buscar","Busca por nombre, NIF, organismo o convocatoria."],
  ["/concesiones","Concesiones","Filtra registros e importes concedidos."],
  ["/convocatorias","Convocatorias","Consulta programas y sus documentos disponibles."],
  ["/beneficiarios","Beneficiarios","Explora concesiones y denominaciones por entidad."],
  ["/organismos","Organismos","Consulta fichas de órganos diferenciados por administración."],
  ["/fuentes/concesiones","BDNS reciente","Explora la página reciente consultada, separada del histórico."],
];
const Page=()=> <><PageIntro eyebrow="Explorar" title="Busca en los datos públicos"><p>Elige una entrada para consultar registros y fuentes.</p></PageIntro><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{items.map(([href,title,description])=><Link href={href} key={href} className="rounded-xl border border-line bg-elev p-4 transition-colors hover:bg-highlight"><h2 className="font-display text-lg font-bold text-accent">{title}</h2><p className="mt-1 text-sm text-muted">{description}</p></Link>)}</div></>;
export default Page;
