"use client";

import { ChevronRight, X } from "lucide-react";
import { useId, useState, type ReactNode } from "react";

type MatchDialogProps = {
  title: string;
  actionLabel?: string;
  summary: ReactNode;
  children: ReactNode;
};

const showDialog = (node: HTMLDialogElement | null) => node?.showModal();

export function MatchDialog({ title, actionLabel = "Detalles", summary, children }: MatchDialogProps) {
  const [open, setOpen] = useState(false);
  const titleId = useId();

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="grid w-full cursor-pointer grid-cols-[1fr_auto] items-center gap-x-2 rounded-b-xl border-t border-line bg-subtle/50 px-4 py-3 text-left transition-colors hover:bg-highlight sm:px-5"
      >
        {summary}
        <span className="inline-flex items-center gap-1 py-1 text-sm font-bold text-accent">
          {actionLabel}<span className="sr-only"> de {title}</span>
          <ChevronRight size={18} aria-hidden="true" />
        </span>
      </button>
      {open && (
        <dialog
          ref={showDialog}
          onClose={() => setOpen(false)}
          aria-labelledby={titleId}
          className="m-auto max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-xl overflow-y-auto overscroll-contain rounded-2xl border border-line-strong bg-elev p-0 text-ink shadow-2xl backdrop:bg-black/55 [html:has(&:modal)]:overflow-hidden"
          onClick={(event) => {
            if (event.target === event.currentTarget) event.currentTarget.close();
          }}
        >
          <div>
            <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-line bg-elev py-3 pr-3 pl-4 sm:pl-5">
              <div>
                <p className="text-xs font-bold tracking-wider text-muted uppercase">Identidad sin confirmar</p>
                <h2 id={titleId} className="mt-1 text-xl leading-tight font-extrabold sm:text-2xl">{title}</h2>
              </div>
              <button
                type="button"
                aria-label="Cerrar detalles"
                className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full bg-subtle hover:bg-highlight"
                onClick={(event) => event.currentTarget.closest("dialog")?.close()}
              >
                <X size={20} aria-hidden="true" />
              </button>
            </header>
            {children}
          </div>
        </dialog>
      )}
    </>
  );
}
