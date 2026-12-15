import Link from "next/link";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import type { Theme } from "@/lib/theme";

export function SiteFooter({ theme }: { theme: Theme }) {
  return (
    <footer className="border-t border-border bg-chrome">
      <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-x-6 gap-y-4 px-4 py-6 sm:px-6">
        <div className="grid gap-1 text-sm text-muted">
          <p>FurMarket is in early development. Safe-for-work content only.</p>
          <nav aria-label="Legal" className="flex gap-4">
            <Link href="/legal/terms" className="text-link underline underline-offset-4">
              Terms (draft)
            </Link>
            <Link href="/legal/privacy" className="text-link underline underline-offset-4">
              Privacy (draft)
            </Link>
          </nav>
        </div>
        <ThemeToggle initial={theme} />
      </div>
    </footer>
  );
}
