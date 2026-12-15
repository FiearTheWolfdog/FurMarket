"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { Button, type ButtonVariant } from "./button";

// A submit button that shows a pending label and blocks a second click while its form is sending.
export function SubmitButton({
  children,
  pendingLabel,
  variant,
}: {
  children: ReactNode;
  pendingLabel: string;
  variant?: ButtonVariant;
}) {
  const { pending } = useFormStatus();

  return (
    <Button type="submit" variant={variant} loading={pending} loadingLabel={pendingLabel}>
      {children}
    </Button>
  );
}
