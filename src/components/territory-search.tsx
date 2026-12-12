import { MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";

export const territoryPath = "/explorar/territorios";

export const TerritorySearch = ({ query = "" }: { query?: string }) => (
  <form action={territoryPath} role="search" aria-label="Territorios"
    className="flex min-w-0 items-center gap-2 rounded-xl border border-ink bg-elev p-2 pl-3 focus-within:ring-2 focus-within:ring-accent/40 sm:gap-3 sm:pl-4">
    <MapPin size={21} aria-hidden="true" className="shrink-0 text-accent" />
    <input name="q" type="search" defaultValue={query} maxLength={100}
      aria-label="Municipio, provincia o comunidad autónoma" placeholder="Municipio, provincia o CCAA"
      className="min-w-0 flex-1 text-base placeholder:text-muted focus:outline-none" />
    <Button type="submit" className="px-3">Buscar</Button>
  </form>
);
