"use client";

import { useEffect, useId, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

type Suggestion = { key: string; name: string; context: string };

export function TerritoryField({ query, path }: { query: string; path: string }) {
  const router = useRouter();
  const id = useId();
  const [value, setValue] = useState(query);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Suggestion[]>([]);
  const [searching, setSearching] = useState(false);
  const [active, setActive] = useState(-1);

  useEffect(() => {
    if (!open || value.trim().length < 2) return;
    const controller = new AbortController();
    // Keep the list quiet during typing and fast lookups.
    const hint = setTimeout(() => setSearching(true), 400);
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`${path}/sugerencias?q=${encodeURIComponent(value)}`, { signal: controller.signal });
        if (!response.ok) return;
        const rows = await response.json();
        if (!controller.signal.aborted) setItems(rows);
      } catch {
        // The normal GET form remains available if suggestions fail.
      } finally {
        clearTimeout(hint);
        if (!controller.signal.aborted) setSearching(false);
      }
    }, 180);
    return () => {
      clearTimeout(timer);
      clearTimeout(hint);
      controller.abort();
    };
  }, [open, path, value]);

  const visible = open && items.length > 0;
  const choose = (item: Suggestion) => {
    setOpen(false);
    router.push(`${path}/${item.key}`);
  };
  return (
    <>
      <input name="q" type="search" value={value} maxLength={100} autoComplete="off"
        role="combobox" aria-autocomplete="list" aria-controls={id} aria-expanded={visible}
        aria-activedescendant={visible && active >= 0 ? `${id}-${active}` : undefined}
        aria-label="Municipio, provincia o comunidad autónoma" placeholder="Busca un lugar"
        onChange={event => {
          setValue(event.target.value);
          setItems([]);
          setSearching(false);
          setActive(-1);
          setOpen(true);
        }}
        onFocus={() => { setSearching(false); setOpen(true); setActive(-1); }}
        onBlur={() => setOpen(false)}
        onKeyDown={event => {
          if (event.key === "Escape" && open) {
            event.preventDefault();
            setOpen(false);
          }
          if (!visible) return;
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            const next = event.key === "ArrowDown" ? (active + 1) % items.length : active < 1 ? items.length - 1 : active - 1;
            setActive(next);
            document.getElementById(`${id}-${next}`)?.scrollIntoView({block: "nearest"});
          } else if (event.key === "Enter" && items[active]) {
            event.preventDefault();
            choose(items[active]);
          }
        }}
        className="min-w-0 flex-1 text-base placeholder:text-muted focus:outline-none" />
      <Button type="submit" className="px-3">Buscar</Button>
      {open && searching && !visible && (
        <div role="status" className="eyebrow loading-label absolute inset-x-0 top-full z-30 mt-1 rounded-lg border border-ink bg-elev px-4 py-4 shadow-lg">
          Buscando lugares…
        </div>
      )}
      <ul id={id} role="listbox" aria-label="Lugares" hidden={!visible}
        className="absolute inset-x-0 top-full z-30 mt-1 max-h-72 overflow-y-auto rounded-lg border border-ink bg-elev shadow-lg">
        {items.map((item, i) => (
          <li key={item.key} id={`${id}-${i}`} role="option" aria-selected={i === active}
            onMouseDown={event => event.preventDefault()} onClick={() => choose(item)}
            className="cursor-pointer border-b border-line px-4 py-2 wrap-anywhere last:border-b-0 hover:bg-highlight aria-selected:bg-highlight">
            <span className="block font-bold">{item.name}</span>
            <span className="block text-sm text-muted">{item.context}</span>
          </li>
        ))}
      </ul>
    </>
  );
}
