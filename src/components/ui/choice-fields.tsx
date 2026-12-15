import { useId, type InputHTMLAttributes, type ReactNode } from "react";
import { FieldMessages } from "./field";

type NativeProps = Omit<InputHTMLAttributes<HTMLInputElement>, "id" | "className" | "type">;

interface ChoiceProps {
  hint?: string | undefined;
  errors?: string[] | undefined;
  id?: string | undefined;
}

function useChoiceIds(
  id: string | undefined,
  hint: string | undefined,
  errors: string[] | undefined,
) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const hintId = `${controlId}-hint`;
  const errorId = `${controlId}-error`;
  const hasErrors = Boolean(errors?.length);
  return {
    controlId,
    hintId,
    errorId,
    describedBy:
      [hint ? hintId : null, hasErrors ? errorId : null].filter(Boolean).join(" ") || undefined,
    invalid: hasErrors ? (true as const) : undefined,
  };
}

interface CheckboxFieldProps extends ChoiceProps, NativeProps {
  name: string;
  label: ReactNode;
}

// The whole row is the label, so the click target is at least 44 px tall.
export function CheckboxField({ label, hint, errors, id, ...inputProps }: CheckboxFieldProps) {
  const ids = useChoiceIds(id, hint, errors);
  return (
    <div className="grid gap-1">
      <label className="flex min-h-11 cursor-pointer items-start gap-3 py-2">
        <input
          id={ids.controlId}
          type="checkbox"
          aria-describedby={ids.describedBy}
          aria-invalid={ids.invalid}
          className="mt-0.5 size-5 shrink-0 accent-primary"
          {...inputProps}
        />
        <span>{label}</span>
      </label>
      {hint ? (
        <p id={ids.hintId} className="pl-8 text-sm text-muted">
          {hint}
        </p>
      ) : null}
      <FieldMessages id={ids.errorId} errors={errors} />
    </div>
  );
}

export interface RadioOption {
  value: string;
  label: ReactNode;
  description?: string;
}

interface RadioGroupFieldProps extends ChoiceProps {
  legend: string;
  name: string;
  options: RadioOption[];
  defaultValue?: string | undefined;
  required?: boolean | undefined;
}

export function RadioGroupField({
  legend,
  name,
  options,
  defaultValue,
  required,
  hint,
  errors,
  id,
}: RadioGroupFieldProps) {
  const ids = useChoiceIds(id, hint, errors);
  return (
    <fieldset
      role="radiogroup"
      aria-describedby={ids.describedBy}
      aria-invalid={ids.invalid}
      aria-required={required || undefined}
      className="grid gap-1"
    >
      <legend className="mb-1 text-sm font-medium text-fg-strong">
        {legend}
        {required ? <span className="font-normal text-muted"> (required)</span> : null}
      </legend>
      {hint ? (
        <p id={ids.hintId} className="text-sm text-muted">
          {hint}
        </p>
      ) : null}
      {options.map((option, index) => (
        <label key={option.value} className="flex min-h-11 cursor-pointer items-start gap-3 py-2">
          <input
            id={index === 0 ? ids.controlId : undefined}
            type="radio"
            name={name}
            value={option.value}
            defaultChecked={defaultValue === option.value}
            required={required}
            className="mt-0.5 size-5 shrink-0 accent-primary"
          />
          <span>
            {option.label}
            {option.description ? (
              <span className="block text-sm text-muted">{option.description}</span>
            ) : null}
          </span>
        </label>
      ))}
      <FieldMessages id={ids.errorId} errors={errors} />
    </fieldset>
  );
}

interface SwitchFieldProps extends ChoiceProps, NativeProps {
  name: string;
  label: string;
}

// An on or off setting that takes effect as soon as the form is saved. The position of the knob,
// not just its color, shows the state.
export function SwitchField({ label, hint, errors, id, ...inputProps }: SwitchFieldProps) {
  const ids = useChoiceIds(id, hint, errors);
  return (
    <div className="grid gap-1">
      <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4 py-2">
        <span className="grid">
          <span className="font-medium text-fg-strong">{label}</span>
          {hint ? (
            <span id={ids.hintId} className="text-sm text-muted">
              {hint}
            </span>
          ) : null}
        </span>
        <input
          id={ids.controlId}
          type="checkbox"
          role="switch"
          aria-describedby={ids.describedBy}
          aria-invalid={ids.invalid}
          className="switch"
          {...inputProps}
        />
      </label>
      <FieldMessages id={ids.errorId} errors={errors} />
    </div>
  );
}
