"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { safeReturnPath } from "@/lib/redirect";
import { defineAction, type ActionResult } from "@/server/http/define-action";
import { readForm } from "@/server/http/form";
import { registerSchema, signInSchema } from "./schemas";
import { registerAccountPaced, signInAccount, signOutAccount } from "./service";

// What a form re-renders with after a failed submit: the result plus the non-secret values.
export type FormState = (ActionResult<unknown> & { values?: Record<string, string> }) | null;

const registerFields = [
  "displayName",
  "username",
  "email",
  "password",
  "ageGroup",
  "acceptTerms",
] as const;
const signInFields = ["email", "password", "next"] as const;

function keepVisible(input: Record<string, string | undefined>, keys: readonly string[]) {
  const values: Record<string, string> = {};
  for (const key of keys) {
    const value = input[key];
    if (value !== undefined) values[key] = value;
  }
  return values;
}

const register = defineAction({
  name: "accounts.register",
  access: "public",
  input: registerSchema,
  rateLimit: {
    ip: { window: 3600, max: 5 },
    // Keyed by email alone so nobody can use sign-up to flood someone else's inbox.
    subject: { rule: { window: 3600, max: 3 }, key: (input) => input.email },
  },
  handler: async (context, input) => {
    await registerAccountPaced(context, input);
    return { email: input.email };
  },
});

const signIn = defineAction({
  name: "accounts.sign-in",
  access: "public",
  input: signInSchema,
  rateLimit: {
    ip: { window: 900, max: 30 },
    subject: {
      rule: { window: 900, max: 5 },
      key: (input, context) => `${input.email}|${context.ip}`,
    },
  },
  handler: async (context, input) => {
    await signInAccount(context, input);
    return { returnTo: safeReturnPath(input.next) };
  },
});

const signOut = defineAction({
  name: "accounts.sign-out",
  access: "user",
  input: z.strictObject({}),
  handler: async (context) => {
    await signOutAccount(context);
  },
});

export async function registerFormAction(
  _state: FormState,
  formData: FormData,
): Promise<FormState> {
  const input = readForm(formData, registerFields);
  const result = await register(input);
  return {
    ...result,
    values: keepVisible(input, ["displayName", "username", "email", "ageGroup"]),
  };
}

export async function signInFormAction(_state: FormState, formData: FormData): Promise<FormState> {
  const input = readForm(formData, signInFields);
  const result = await signIn(input);
  if (result.ok) redirect(result.data.returnTo);
  return { ...result, values: keepVisible(input, ["email", "next"]) };
}

export async function signOutFormAction(): Promise<void> {
  // Whether or not a session was still valid, the person ends up signed out and back home.
  await signOut({});
  redirect("/");
}
