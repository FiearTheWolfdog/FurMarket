import type { InputHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";
import { cx } from "@/lib/cx";
import { Field, controlClasses, type FieldProps } from "./field";

type SharedProps = Pick<FieldProps, "label" | "hint" | "errors" | "required" | "id">;

interface TextFieldProps
  extends
    SharedProps,
    Omit<InputHTMLAttributes<HTMLInputElement>, "id" | "className" | "required"> {
  name: string;
}

export function TextField({ label, hint, errors, required, id, ...inputProps }: TextFieldProps) {
  return (
    <Field label={label} hint={hint} errors={errors} required={required} id={id}>
      {(control) => <input {...control} className={controlClasses} {...inputProps} />}
    </Field>
  );
}

interface TextareaFieldProps
  extends
    SharedProps,
    Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "id" | "className" | "required"> {
  name: string;
}

export function TextareaField({
  label,
  hint,
  errors,
  required,
  id,
  rows = 4,
  ...textareaProps
}: TextareaFieldProps) {
  return (
    <Field label={label} hint={hint} errors={errors} required={required} id={id}>
      {(control) => (
        <textarea
          {...control}
          rows={rows}
          className={cx(controlClasses, "py-2")}
          {...textareaProps}
        />
      )}
    </Field>
  );
}

interface SelectFieldProps
  extends
    SharedProps,
    Omit<SelectHTMLAttributes<HTMLSelectElement>, "id" | "className" | "required"> {
  name: string;
}

export function SelectField({
  label,
  hint,
  errors,
  required,
  id,
  children,
  ...selectProps
}: SelectFieldProps) {
  return (
    <Field label={label} hint={hint} errors={errors} required={required} id={id}>
      {(control) => (
        <select {...control} className={controlClasses} {...selectProps}>
          {children}
        </select>
      )}
    </Field>
  );
}
