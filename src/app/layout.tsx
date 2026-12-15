import type { Metadata } from "next";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { SkipLink } from "@/components/layout/skip-link";
import { ToastProvider } from "@/components/ui/toast";
import { getEnv } from "@/config/env";
import { THEME_COOKIE, parseTheme } from "@/lib/theme";
import "@/styles/globals.css";
import { bodyFont, displayFont } from "./fonts";

export async function generateMetadata(): Promise<Metadata> {
  return {
    metadataBase: new URL(getEnv().APP_URL),
    title: { default: "FurMarket", template: "%s · FurMarket" },
    description:
      "A portfolio and commission marketplace for the furry community. Under construction.",
    // Keep the unfinished site out of search results until launch.
    robots: { index: false, follow: false },
  };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // The CSP nonce is created per request in src/proxy.ts, so every page must render per request.
  await connection();
  // The chosen theme is rendered into the page here, so the first paint already has the right
  // colors and no script is needed (see src/lib/theme.ts).
  const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value);

  return (
    <html lang="en" data-theme={theme} className={`${bodyFont.variable} ${displayFont.variable}`}>
      <body className="flex min-h-dvh flex-col antialiased">
        <SkipLink />
        <ToastProvider>
          <SiteHeader />
          {/* The skip link lands here, so it must be focusable; pages never render their own <main>. */}
          <main id="main" tabIndex={-1} className="flex-1 focus-visible:outline-none">
            {children}
          </main>
          <SiteFooter theme={theme} />
        </ToastProvider>
      </body>
    </html>
  );
}
