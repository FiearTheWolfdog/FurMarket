"use client";

import { getErrorDigest } from "@/lib/errors";
import "@/styles/globals.css";

// Replaces the root layout when it fails, so it must render its own document and import its own
// styles. It cannot read the theme cookie, so it uses the default (dark).
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  const digest = getErrorDigest(error);

  return (
    <html lang="en" data-theme="dark">
      <body className="min-h-dvh antialiased">
        <title>Something went wrong · FurMarket</title>
        <main
          id="main"
          className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-4 px-6 py-16"
        >
          <h1 className="text-3xl font-extrabold text-fg-strong">Something went wrong</h1>
          <p>An unexpected problem stopped the site from loading. Trying again often fixes it.</p>
          {digest ? (
            <p className="text-sm text-muted">
              Error reference: <code>{digest}</code>
            </p>
          ) : null}
          <div>
            <button
              type="button"
              onClick={() => retry()}
              className="min-h-11 rounded-md bg-primary px-4 font-medium text-primary-fg hover:bg-primary-hover"
            >
              Try again
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
