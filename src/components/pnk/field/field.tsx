import { useId, type ReactNode } from "react";
import { FormMessage } from "../form-message";
import { FIELD, HINT, INPUT, INPUT_INVALID, INPUT_MONO, INPUT_VALID, INPUT_WORDS } from "./classes";

/**
 * Field: the one text field. An uppercase label, a single line of input and,
 * when something is wrong, a red border with a Form Message directly under it.
 * A hint is one muted line in the same place, when nothing is wrong.
 *
 * - Every field has a visible label. A placeholder is an example of the
 *   format, never the label.
 * - IDs, handles and times are Share Tech Mono, which is the default. Set
 *   `mono={false}` for a field that holds ordinary words.
 * - The error says what to do next, not only what went wrong.
 *
 * It posts with its form and needs no JavaScript, so it takes `defaultValue`
 * only. The design system's `value` with `onChange`, `disabled` and `readOnly`
 * are not built here: no form uses them yet.
 *
 * The label and the input's border are EVA-UI's Input. The 44px height, the
 * fill, the type size and the error treatment are Pur N' Kleen's.
 *
 * Design system: project/components/Field/README.md.
 */

export interface FieldProps {
  label: ReactNode;
  /** The name the value posts under. */
  name: string;
  /** The input's id. One is made up when this is left out. */
  id?: string;
  defaultValue?: string;
  /** An example of the format, as in "Handle_As_On_RSI". */
  placeholder?: string;
  /** One line about what goes in the field, as in "Your time, PST." An error takes its place. */
  hint?: ReactNode;
  /** What is wrong and what to do next. It turns the border red. */
  error?: ReactNode;
  /** The word or two that names the error, as in "Already linked". */
  errorLabel?: ReactNode;
  mono?: boolean;
  /** `numeric` asks a phone for its number keyboard. */
  inputMode?: "text" | "numeric";
  className?: string;
}

export function Field({
  label,
  name,
  id,
  defaultValue,
  placeholder,
  hint,
  error,
  errorLabel,
  mono = true,
  inputMode,
  className,
}: FieldProps) {
  const ownId = useId();
  const inputId = id ?? ownId;
  const invalid = error != null;
  const hinted = !invalid && hint != null;
  const messageId = `${inputId}-msg`;

  return (
    <div
      className={className ? `${FIELD} ${className}` : FIELD}
      data-invalid={invalid ? "true" : undefined}
    >
      <label className="eu-field-label" htmlFor={inputId}>
        {label}
      </label>
      <input
        id={inputId}
        className={[
          INPUT,
          mono ? INPUT_MONO : INPUT_WORDS,
          invalid ? INPUT_INVALID : INPUT_VALID,
        ].join(" ")}
        type="text"
        name={name}
        defaultValue={defaultValue}
        placeholder={placeholder}
        inputMode={inputMode}
        autoComplete="off"
        spellCheck={false}
        data-mono={mono ? "true" : undefined}
        aria-invalid={invalid ? true : undefined}
        aria-describedby={invalid || hinted ? messageId : undefined}
      />
      {invalid ? (
        <FormMessage tone="error" id={messageId} label={errorLabel}>
          {error}
        </FormMessage>
      ) : null}
      {hinted ? (
        <p id={messageId} className={HINT}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}
