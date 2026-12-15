"use client";

import { useEffect, useRef, type ReactNode } from "react";

// When a form is replaced by its confirmation, the focused submit button disappears and keyboard
// and screen reader users would be dropped back at the top of the page. Wrapping the confirmation
// in this moves focus to it, so it is read out and they carry on from there.
export function FocusTarget({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    ref.current?.focus();
  }, []);

  return (
    <div ref={ref} tabIndex={-1} className="rounded-md focus-visible:outline-offset-4">
      {children}
    </div>
  );
}
