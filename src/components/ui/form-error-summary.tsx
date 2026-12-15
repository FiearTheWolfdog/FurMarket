"use client";

import { useEffect, useRef, type MouseEvent } from "react";

export interface SummaryError {
  /** In-page link to the field with the problem, for example "#register-email". */
  href: string;
  message: string;
}

// Shown at the top of a form after a failed submit. It takes focus, so screen reader and keyboard
// users land on it, and each message links to its field: following a link moves focus to the
// field itself (a plain fragment link scrolls to it but, in some browsers, does not focus it).
// Pass something that changes with every submission (such as the form state) as `focusToken`, so
// it re-focuses even when the same problems come back.
export function FormErrorSummary({
  errors,
  focusToken,
  title = "There is a problem",
}: {
  errors: SummaryError[];
  focusToken: unknown;
  title?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const hasErrors = errors.length > 0;

  useEffect(() => {
    if (hasErrors) ref.current?.focus();
  }, [focusToken, hasErrors]);

  if (!hasErrors) return null;

  return (
    <div
      ref={ref}
      tabIndex={-1}
      role="alert"
      className="rounded-md border border-danger bg-raised p-4 text-sm text-fg"
    >
      <p className="font-semibold text-danger">{title}</p>
      <ul className="mt-2 grid list-disc gap-1 pl-5">
        {errors.map((error) => (
          <li key={error.href}>
            <a
              href={error.href}
              onClick={(event) => focusTarget(event, error.href)}
              className="text-link underline underline-offset-4"
            >
              {error.message}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

function focusTarget(event: MouseEvent<HTMLAnchorElement>, href: string) {
  const target = document.getElementById(href.replace(/^#/, ""));
  if (!target) return;
  event.preventDefault();
  target.scrollIntoView({ block: "center" });
  target.focus();
}
