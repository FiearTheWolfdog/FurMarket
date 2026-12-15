import type { ReactNode } from "react";
import { Alert } from "./alert";

// A safe, plain-language failure message. Never put technical detail in `description`; use
// `reference` for an error id that support can look up in the logs.
export function ErrorState({
  title = "Something went wrong",
  description,
  reference,
  action,
}: {
  title?: string;
  description: string;
  reference?: string | undefined;
  /** Usually a retry button. */
  action?: ReactNode;
}) {
  return (
    <div className="grid gap-3">
      <Alert tone="error" title={title}>
        <p>{description}</p>
        {reference ? (
          <p className="text-muted">
            Error reference: <code>{reference}</code>
          </p>
        ) : null}
      </Alert>
      {action ? <div>{action}</div> : null}
    </div>
  );
}
