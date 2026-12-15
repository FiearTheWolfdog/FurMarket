import { useId, type ReactNode } from "react";
import { Icon } from "./icon";

export interface FieldControlProps {
  id: string;
  "aria-describedby": string | undefined;
  "aria-invalid": true | undefined;
  required: boolean | undefined;
}

export interface FieldProps {
  label: string;
  hint?: string | undefined;
  errors?: string[] | undefined;
  required?: boolean | undefined;
  /** A stable id, so an error summary can link to the control. Generated when omitted. */
  id?: string | undefined;
  children: (control: FieldControlProps) => ReactNode;
}

// The shared look of text-like controls. 44 px tall; an invalid control gets a danger outline,
// and the error text beside it carries an icon and a "Error:" prefix, so color is never alone.
export const controlClasses =
  "min-h-11 w-full rounded-md border border-input-border bg-input px-3 py-2 text-fg placeholder:text-muted aria-[invalid=true]:border-danger disabled:cursor-not-allowed disabled:opacity-60";

export function FieldMessages({ id, errors }: { id: string; errors: string[] | undefined }) {
  if (!errors?.length) return null;
  return (
    <p id={id} className="flex items-start gap-1.5 text-sm text-danger">
      <Icon name="alert-circle" className="mt-0.5 size-4 shrink-0" />
      <span>
        <span className="sr-only">Error: </span>
        {errors.join(" ")}
      </span>
    </p>
  );
}

export function Field({ label, hint, errors, required, id, children }: FieldProps) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const hintId = `${controlId}-hint`;
  const errorId = `${controlId}-error`;
  const hasErrors = Boolean(errors?.length);
  const describedBy =
    [hint ? hintId : null, hasErrors ? errorId : null].filter(Boolean).join(" ") || undefined;

  return (
    <div className="grid gap-1.5">
      <label htmlFor={controlId} className="text-sm font-medium text-fg-strong">
        {label}
        {required ? <span className="font-normal text-muted"> (required)</span> : null}
      </label>
      {children({
        id: controlId,
        "aria-describedby": describedBy,
        "aria-invalid": hasErrors ? true : undefined,
        required,
      })}
      {hint ? (
        <p id={hintId} className="text-sm text-muted">
          {hint}
        </p>
      ) : null}
      <FieldMessages id={errorId} errors={errors} />
    </div>
  );
}
