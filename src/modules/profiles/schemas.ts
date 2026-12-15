import { z } from "zod";

// Rules for D-11 (recommended defaults): 3 to 24 letters, numbers, or underscores, unique
// regardless of case. Names that look official or collide with site routes are reserved.
export const reservedUsernames: ReadonlySet<string> = new Set([
  "about",
  "abuse",
  "account",
  "admin",
  "administrator",
  "api",
  "contact",
  "creator",
  "creators",
  "dashboard",
  "furmarket",
  "help",
  "legal",
  "listing",
  "listings",
  "login",
  "mail",
  "messages",
  "mod",
  "moderator",
  "notifications",
  "null",
  "official",
  "privacy",
  "register",
  "request",
  "requests",
  "root",
  "search",
  "security",
  "settings",
  "signin",
  "signup",
  "staff",
  "support",
  "system",
  "terms",
  "undefined",
  "verify",
  "www",
]);

// Control characters and bidirectional overrides (used to disguise names) are never allowed.
const forbiddenInNames = /[\p{Cc}\u202A-\u202E\u2066-\u2069]/u;

export const displayNameSchema = z
  .string()
  .transform((value) => value.trim().normalize("NFC"))
  .pipe(
    z
      .string()
      .min(1, "Enter a display name.")
      .max(80, "Use 80 characters or fewer.")
      .refine((value) => !forbiddenInNames.test(value), "Remove special control characters."),
  );

export const usernameSchema = z
  .string()
  .transform((value) => value.trim())
  .pipe(
    z
      .string()
      .regex(/^[A-Za-z0-9_]{3,24}$/, "Use 3 to 24 letters, numbers, or underscores.")
      .refine((value) => !reservedUsernames.has(value.toLowerCase()), "That username is reserved."),
  );
