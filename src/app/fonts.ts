import localFont from "next/font/local";

// Self-hosted from npm packages (OFL licensed), so no request ever goes to a font service.
// Latin only for now; other scripts fall back to the system font.
export const bodyFont = localFont({
  src: "../../node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2",
  variable: "--font-body",
  weight: "100 900",
  display: "swap",
});

export const displayFont = localFont({
  src: "../../node_modules/@fontsource-variable/nunito/files/nunito-latin-wght-normal.woff2",
  variable: "--font-display",
  weight: "200 1000",
  display: "swap",
});
