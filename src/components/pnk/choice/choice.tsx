import { useId, type ReactNode } from "react";

/**
 * Choice: picks exactly one of two or three short options, drawn as joined
 * plates. The chosen one is filled gold.
 *
 * - It is native radio inputs, so it posts with its form and works with
 *   JavaScript off: the arrow keys move between options and one is always
 *   chosen.
 * - Start with the safer option chosen. On the members page that is Affiliate.
 * - Option labels are one or two words. For four or more options, or long
 *   ones, this is the wrong control.
 * - It only sets a value in a form. A button next to it saves.
 *
 * `block` stretches it to the full width below lg, where a form stacks. The
 * design system's `block` does so at every width; this one follows Table's
 * `stack`, since the forms here stack below lg only.
 *
 * The design system's `value` with `onChange` and `disabled` are not built
 * here: no form uses them yet.
 *
 * It is Pur N' Kleen's own. Only the label is EVA-UI's, so every other value
 * is here.
 *
 * Design system: project/components/Choice/README.md.
 */

export interface ChoiceOption {
  value: string;
  label: ReactNode;
}

export interface ChoiceProps {
  label: ReactNode;
  /** The name the chosen value posts under. */
  name: string;
  /** Two or three. A string is both the value and the label. */
  options: Array<ChoiceOption | string>;
  /** The option chosen to begin with. One always is. */
  defaultValue: string;
  /** Takes the full width below lg. */
  block?: boolean;
  className?: string;
}

const CHOICE = "eu-choice flex min-w-0 flex-col gap-2";

const OPTIONS = "inline-flex self-start border-[1.5px] border-(--eu-border) bg-(--eu-surface)";
const OPTIONS_BLOCK = "max-lg:flex max-lg:self-stretch";

const OPTION = "relative flex flex-1 border-l-[1.5px] border-(--eu-border) first:border-l-0";

/** The radio itself covers its plate and is not seen: the plate shows its state. */
const RADIO = "peer absolute inset-0 m-0 size-full cursor-pointer opacity-0";

/** 41px and the two 1.5px borders make the 44px every control is tall. */
const PLATE =
  "font-telop flex min-h-[41px] flex-1 items-center justify-center px-3.5 text-[13px] leading-none font-bold tracking-[0.08em] whitespace-nowrap text-(--eu-ink) uppercase peer-checked:bg-(--eu-accent) peer-checked:text-(--eu-accent-ink) peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-(--eu-ink)";

export function Choice({
  label,
  name,
  options,
  defaultValue,
  block = false,
  className,
}: ChoiceProps) {
  const labelId = useId();

  return (
    <div
      className={className ? `${CHOICE} ${className}` : CHOICE}
      role="radiogroup"
      aria-labelledby={labelId}
      data-block={block ? "true" : undefined}
    >
      <span id={labelId} className="eu-field-label">
        {label}
      </span>
      <div className={block ? `${OPTIONS} ${OPTIONS_BLOCK}` : OPTIONS}>
        {options.map((option) => {
          const value = typeof option === "string" ? option : option.value;
          return (
            <label key={value} className={OPTION}>
              <input
                className={RADIO}
                type="radio"
                name={name}
                value={value}
                defaultChecked={value === defaultValue}
              />
              <span className={PLATE}>{typeof option === "string" ? option : option.label}</span>
            </label>
          );
        })}
      </div>
    </div>
  );
}
