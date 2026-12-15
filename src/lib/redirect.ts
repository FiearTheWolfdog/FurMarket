const fallback = "/account";

// Only same-site paths are allowed as a post-sign-in destination, so the `next` parameter can
// never send someone to another site.
export function safeReturnPath(value: string | null | undefined): string {
  if (!value) return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return fallback;
  if (/[\u0000-\u001f]/.test(value)) return fallback;
  return value;
}
