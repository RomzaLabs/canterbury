import { useId, type ReactNode } from "react";
import { FormMessage } from "../form-message";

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

/*
 * EVA-UI's stylesheet is not in a cascade layer, so it beats Tailwind's
 * utilities wherever both set a property. Each `!` below marks a value that
 * has to win over `.eu-field` or `.eu-input`.
 */

const FIELD = "eu-field min-w-0 gap-2!";

/** EVA-UI's input, 44px tall and square, on the surface fill. */
const INPUT =
  "eu-input m-0 min-h-11 appearance-none rounded-none bg-(--eu-surface)! px-3! py-0! text-[15px]! leading-none! placeholder:text-(--eu-muted) placeholder:opacity-100";
const INPUT_MONO = "tracking-normal tabular-nums";
const INPUT_WORDS = "font-telop! tracking-[0.02em]";
/** The border turns gold under the pointer and with the focus outline. */
const INPUT_VALID = "hover:border-(--eu-accent)! focus-visible:border-(--eu-accent)!";
/** In error the border is a frame line in red, and stays red. */
const INPUT_INVALID = "border-2! border-(--eu-alert)!";

const HINT = "eu-field-hint m-0 font-mono text-[11px] leading-[1.4] text-(--eu-muted)";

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
