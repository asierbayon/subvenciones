import type { PuertaAlert } from "./puertas";

type Candidatura = {
  nombre: string;
  logo?: string;
  fuente2019?: string;
};

// Match the whole electoral list. A coalition may have its own name and logo.
const listas = new Map<string, Candidatura>([
  ["PP", { nombre: "Partido Popular (PP)", logo: "pp" }],
  ["PSOE", { nombre: "PSOE", logo: "psoe" }],
  ["PSOE-A", { nombre: "PSOE de Andalucía", logo: "psoe-a" }],
  ["PSE-EE (PSOE)", { nombre: "PSE-EE (PSOE)", logo: "pse" }],
  ["PSN-PSOE", { nombre: "PSN-PSOE", logo: "psn" }],
  ["PSC-CP", { nombre: "PSC – Candidatura de Progrés", logo: "psc" }],
  ["EAJ-PNV", { nombre: "EAJ-PNV", logo: "pnv" }],
  ["ERC-AM", { nombre: "ERC – Acord Municipal", logo: "erc" }],
  ["MD-ERC-AM", { nombre: "Més Deltebre – ERC-AM", logo: "erc" }],
  ["CS", { nombre: "Ciudadanos (Cs)", logo: "cs" }],
  ["GANEMOS SAL", { nombre: "Ganemos Salamanca", logo: "ganemos-salamanca" }],
  ["VECINOS ARROYOMOLINOS", { nombre: "Vecinos por Arroyomolinos", logo: "vecinos" }],
  ["PR+", { nombre: "Partido Riojano (PR+)", logo: "pr" }],
  ["Avilés:PODEMOS-IU-CXASTURIES", { nombre: "Cambia Avilés (Podemos-IU-CxAsturies)", logo: "cambia-aviles" }],
  ["Puerto Real:PA", { nombre: "Partido Andalucista", logo: "pa" }],
  ["Benifallet:CP", { nombre: "Benifallet – Candidatura de Progrés", logo: "benifallet" }],
  ["JXPOBLE-JUNTS", { nombre: "Junts pel Poble – Junts", logo: "junts" }],
  ["JXCAT-JUNTS", { nombre: "Junts per Catalunya", logo: "junts" }],
  ["GGI-AMUNT", { nombre: "Guanyem Girona – AMUNT", logo: "guanyem-girona" }],
  ["GEROA BAI", { nombre: "Geroa Bai", logo: "geroa-bai" }],
  ["CXS-CP", { nombre: "Compromís x la Seu – CP", logo: "compromis-seu" }],
  ["CIU", { nombre: "CiU", logo: "ciu" }],
]);

// Some mayoral records contain only "C. ELECTORAL". These sources identify
// the 2019 list, which may differ from the one at the start of a merged term.
const alcaldias2019 = [
  {
    municipio: "Salt",
    nombre: "Jordi Viñas i Xifra",
    lista: "ERC-AM",
    fuente: "https://quivoto.cat/observatori/m/salt/alcaldia/jordi-vinas-xifra/",
  },
  {
    municipio: "Forallac",
    nombre: "Josep Sala Leal",
    lista: "JxPoble - JUNTS",
    fuente: "https://quivoto.cat/observatori/m/forallac/regidor/josep-sala-i-leal/",
  },
  {
    municipio: "Benifallet",
    nombre: "Mercè Pedret Ramos",
    lista: "CP",
    fuente: "https://seu-e.cat/documents/28920/9788326/ANUNCI%2BBOPT%2BPROCLAMACIO%2BCANDIDATURES%2BELECCIONS%2BMUNICPALS%2B2019/d8ed0682-2ef2-49d9-9d4e-0e341ed70ec9#page=16",
  },
];

type Cargo = Pick<PuertaAlert, "partido" | "rol" | "municipio" | "politicoNombre" | "mandatoDesde" | "mandatoHasta">;

export function candidatura(cargo: Cargo): Candidatura | null {
  let lista = cargo.partido.trim();
  let fuente2019: string | undefined;
  if (/^C\.\s*ELECTORAL$/i.test(lista)) {
    const inicioValido = cargo.mandatoDesde === "2015-06-13" || cargo.mandatoDesde === "2019-06-15";
    if (cargo.rol !== "alcalde" || !inicioValido || cargo.mandatoHasta !== "2023-06-16") {
      return null;
    }
    const ficha = alcaldias2019.find((a) => a.municipio === cargo.municipio && a.nombre === cargo.politicoNombre);
    if (!ficha) return null;
    lista = ficha.lista;
    fuente2019 = ficha.fuente;
  }
  if (!lista || /^(OTROS|N\.ADS\.|IND)$/i.test(lista)) return null;
  const clave = lista.toUpperCase().replace(/[.'’]/g, "").replace(/\s*-\s*/g, "-");
  const datos = listas.get(`${cargo.municipio}:${clave}`) ?? listas.get(clave) ?? { nombre: lista };
  return fuente2019 ? { ...datos, fuente2019 } : datos;
}
