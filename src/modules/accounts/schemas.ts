import { z } from "zod";
import { displayNameSchema, usernameSchema } from "@/modules/profiles";

const emailSchema = z
  .string()
  .transform((value) => value.trim().toLowerCase())
  .pipe(z.email("Enter a valid email address.").max(254, "Use 254 characters or fewer."));

export const passwordSchema = z
  .string()
  .min(10, "Use at least 10 characters.")
  .max(128, "Use 128 characters or fewer.");

export const ageGroupSchema = z.enum(["ADULT", "TEEN_13_17"], {
  error: "Choose the option that applies to you.",
});

export const registerSchema = z.strictObject({
  displayName: displayNameSchema,
  username: usernameSchema,
  email: emailSchema,
  password: passwordSchema,
  ageGroup: ageGroupSchema,
  acceptTerms: z.literal("on", {
    error: "Accept the Terms and Privacy Policy to continue.",
  }),
});

export const signInSchema = z.strictObject({
  email: emailSchema,
  password: z.string().min(1, "Enter your password.").max(128, "Use 128 characters or fewer."),
  next: z.string().max(200).optional(),
});

export type RegisterInput = z.output<typeof registerSchema>;
export type SignInInput = z.output<typeof signInSchema>;
