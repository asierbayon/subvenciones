"use client";

import Link, { useLinkStatus } from "next/link";
import type { ComponentProps } from "react";
import { createPortal } from "react-dom";

function PendingResult() {
  const { pending } = useLinkStatus();
  if (!pending) return null;
  return createPortal(
    <span role="status" className="result-progress pointer-events-none fixed inset-x-0 top-0 z-50 h-1 origin-left bg-flame">
      <span className="sr-only">Cargando datos</span>
    </span>,
    document.body,
  );
}

// A results table can contain hundreds of different destinations. Prefetching
// every visible loading boundary would consume the visitor's request budget.
export default function ResultLink({ children, ...props }: ComponentProps<typeof Link>) {
  return (
    <Link {...props} prefetch={false}>
      {children}
      <PendingResult />
    </Link>
  );
}
