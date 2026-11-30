import type { ChangeEvent } from "react";

type FieldBaseProps = {
  id: string;
  label: string;
  name: string;
  type?: "text" | "email" | "password";
  autoComplete?: string;
  placeholder?: string;
  error?: string;
  hint?: string;
  required?: boolean;
  autoFocus?: boolean;
  maxLength?: number;
};

/**
 * Two modes, one component:
 * - Auth forms pass `value` + `onChange` (controlled), because a failed
 *   submission must restore exactly what the user typed.
 * - Settings forms pass `defaultValue` (uncontrolled), because the browser
 *   already preserves typed values on a failed submission, and remounting the
 *   form is then a reliable way to clear password fields after a success.
 */
type ControlledFieldProps = FieldBaseProps & {
  value: string;
  onChange: (value: string) => void;
};

type UncontrolledFieldProps = FieldBaseProps & {
  defaultValue?: string;
};

export type FieldProps = ControlledFieldProps | UncontrolledFieldProps;

export function Field(props: FieldProps) {
  const {
    id,
    label,
    name,
    type = "text",
    autoComplete,
    placeholder,
    error,
    hint,
    required,
    autoFocus,
    maxLength,
  } = props;

  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy =
    [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(" ") ||
    undefined;

  const valueProps =
    "onChange" in props
      ? {
          value: props.value,
          onChange: (event: ChangeEvent<HTMLInputElement>) =>
            props.onChange(event.target.value),
        }
      : { defaultValue: props.defaultValue };

  return (
    <div className="space-y-1.5">
      <label
        htmlFor={id}
        className="block text-sm font-medium text-foreground"
      >
        {label}
      </label>

      <input
        {...valueProps}
        id={id}
        name={name}
        type={type}
        autoComplete={autoComplete}
        placeholder={placeholder}
        required={required}
        autoFocus={autoFocus}
        maxLength={maxLength}
        spellCheck={type === "email" ? false : undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={`w-full rounded-md border bg-background px-3 py-2 text-sm text-foreground outline-none transition-colors placeholder:text-muted focus:ring-2 focus:ring-ring ${
          error
            ? "border-danger focus:border-danger"
            : "border-border focus:border-primary"
        }`}
      />

      {hint ? (
        <p id={hintId} className="text-xs text-muted">
          {hint}
        </p>
      ) : null}

      {error ? (
        <p id={errorId} className="text-xs text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
