import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";

export const ArchiveSearch = ({ query = "" }: { query?: string }) => (
  <form action="/buscar" role="search" aria-label="Archivo" className="mb-10 flex max-w-3xl items-center gap-3 rounded-xl border border-line-strong bg-elev p-2 pl-4 focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/20">
    <Search size={21} className="shrink-0 text-accent" aria-hidden="true" />
    <input
      name="q"
      type="search"
      defaultValue={query}
      placeholder="Nombre, NIF o código"
      aria-label="Nombre, organismo, convocatoria o NIF"
      required
      minLength={2}
      className="min-w-0 flex-1 text-base placeholder:text-muted focus:outline-none"
    />
    <Button type="submit">Buscar</Button>
  </form>
);
