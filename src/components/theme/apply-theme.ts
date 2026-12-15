import { themeCookie, type Theme } from "@/lib/theme";

// Applies a theme choice in the browser: changes the colors immediately and remembers the choice
// in a cookie, which the server reads on the next request (see src/lib/theme.ts).
export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  document.cookie = themeCookie(theme, window.location.protocol === "https:");
}
