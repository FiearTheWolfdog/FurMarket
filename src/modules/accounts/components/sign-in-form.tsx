"use client";

import { useActionState } from "react";
import { Alert } from "@/components/ui/alert";
import { TextField } from "@/components/ui/fields";
import { FormErrorSummary, type SummaryError } from "@/components/ui/form-error-summary";
import { SubmitButton } from "@/components/ui/submit-button";
import { signInFormAction } from "../actions";

const fieldIds = { email: "sign-in-email", password: "sign-in-password" } as const;

export function SignInForm({ next, notice }: { next?: string | undefined; notice?: string }) {
  const [state, formAction] = useActionState(signInFormAction, null);
  const error = state && !state.ok ? state.error : undefined;
  const fieldErrors = error?.fieldErrors ?? {};
  const values = state?.values ?? {};
  const summary: SummaryError[] = (Object.keys(fieldIds) as (keyof typeof fieldIds)[]).flatMap(
    (name) => {
      const messages = fieldErrors[name];
      return messages?.length ? [{ href: `#${fieldIds[name]}`, message: messages.join(" ") }] : [];
    },
  );

  return (
    <form action={formAction} className="grid gap-5">
      {notice ? <Alert tone="success">{notice}</Alert> : null}
      <FormErrorSummary errors={summary} focusToken={state} />
      {error && summary.length === 0 ? <Alert tone="error">{error.message}</Alert> : null}
      {next ? <input type="hidden" name="next" value={next} /> : null}

      <TextField
        id={fieldIds.email}
        name="email"
        label="Email"
        type="email"
        required
        autoComplete="email"
        defaultValue={values.email}
        errors={fieldErrors.email}
      />
      <TextField
        id={fieldIds.password}
        name="password"
        label="Password"
        type="password"
        required
        autoComplete="current-password"
        errors={fieldErrors.password}
      />

      <div>
        <SubmitButton pendingLabel="Signing in...">Sign in</SubmitButton>
      </div>
    </form>
  );
}
