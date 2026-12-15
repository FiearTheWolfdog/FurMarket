"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Alert } from "@/components/ui/alert";
import { CheckboxField, RadioGroupField } from "@/components/ui/choice-fields";
import { TextField } from "@/components/ui/fields";
import { FocusTarget } from "@/components/ui/focus-target";
import { FormErrorSummary, type SummaryError } from "@/components/ui/form-error-summary";
import { SubmitButton } from "@/components/ui/submit-button";
import { registerFormAction } from "../actions";

// Explicit ids let the error summary link to each field.
const fieldIds = {
  displayName: "register-display-name",
  username: "register-username",
  email: "register-email",
  password: "register-password",
  ageGroup: "register-age-group",
  acceptTerms: "register-accept-terms",
} as const;

export function RegisterForm() {
  const [state, formAction] = useActionState(registerFormAction, null);

  if (state?.ok) {
    return (
      <FocusTarget>
        <Alert tone="success" title="Check your inbox">
          <p>
            We have sent an email to <strong>{state.values?.email}</strong> with what to do next.
            The link in it expires in 24 hours.
          </p>
        </Alert>
      </FocusTarget>
    );
  }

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
      <FormErrorSummary errors={summary} focusToken={state} />
      {error && summary.length === 0 ? <Alert tone="error">{error.message}</Alert> : null}

      <TextField
        id={fieldIds.displayName}
        name="displayName"
        label="Display name"
        required
        autoComplete="nickname"
        maxLength={80}
        defaultValue={values.displayName}
        errors={fieldErrors.displayName}
      />
      <TextField
        id={fieldIds.username}
        name="username"
        label="Username"
        required
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        hint="3 to 24 letters, numbers, or underscores. This will be part of your public profile address."
        defaultValue={values.username}
        errors={fieldErrors.username}
      />
      <TextField
        id={fieldIds.email}
        name="email"
        label="Email"
        type="email"
        required
        autoComplete="email"
        hint="Never shown publicly."
        defaultValue={values.email}
        errors={fieldErrors.email}
      />
      <TextField
        id={fieldIds.password}
        name="password"
        label="Password"
        type="password"
        required
        autoComplete="new-password"
        minLength={10}
        maxLength={128}
        hint="At least 10 characters. A few random words make a strong, memorable password."
        errors={fieldErrors.password}
      />

      <RadioGroupField
        id={fieldIds.ageGroup}
        legend="Your age"
        name="ageGroup"
        required
        hint="FurMarket is for people 13 and older."
        defaultValue={values.ageGroup}
        errors={fieldErrors.ageGroup}
        options={[
          { value: "ADULT", label: "I am 18 or older" },
          {
            value: "TEEN_13_17",
            label:
              "I am 13 to 17, and a parent or guardian has agreed to the Terms and Privacy Policy for me",
          },
        ]}
      />

      <CheckboxField
        id={fieldIds.acceptTerms}
        name="acceptTerms"
        required
        errors={fieldErrors.acceptTerms}
        label={
          <>
            I agree to the{" "}
            <Link href="/legal/terms" className="text-link underline underline-offset-4">
              Terms of Service
            </Link>{" "}
            and{" "}
            <Link href="/legal/privacy" className="text-link underline underline-offset-4">
              Privacy Policy
            </Link>{" "}
            (drafts)
          </>
        }
      />

      <div>
        <SubmitButton pendingLabel="Creating account...">Create account</SubmitButton>
      </div>
    </form>
  );
}
