export const themes = ["dark", "light", "system"] as const;
export type Theme = (typeof themes)[number];

// Dark is the default (D-04). "system" follows the browser's own light or dark setting in CSS.
export const defaultTheme: Theme = "dark";

// A plain preference cookie: written by the theme control, read by the server when it renders
// <html data-theme>, so the right colors are there on first paint without any script.
export const THEME_COOKIE = "furmarket-theme";
export const THEME_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

export function parseTheme(value: string | null | undefined): Theme {
  return themes.find((theme) => theme === value) ?? defaultTheme;
}

export function themeCookie(theme: Theme, secure: boolean): string {
  return [
    `${THEME_COOKIE}=${theme}`,
    "Path=/",
    `Max-Age=${THEME_COOKIE_MAX_AGE}`,
    "SameSite=Lax",
    ...(secure ? ["Secure"] : []),
  ].join("; ");
}
