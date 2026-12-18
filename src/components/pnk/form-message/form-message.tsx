import type { ReactNode } from "react";

/**
 * Form Message: one line that says what a form did or what to fix. It leads
 * with an uppercase label that names the state, so color never carries the
 * meaning alone.
 *
 * - `error`: what went wrong and what to do next. It sits directly under the
 *   field it is about, which `Field` does through its `error` prop.
 * - `ok`: confirms what just happened and, where it can be undone, says how.
 *
 * The design system's `info` tone is not built here: no form uses it yet.
 *
 * It is Pur N' Kleen's own: EVA-UI has no such part, so every value is here.
 *
 * Design system: project/components/FormMessage/README.md.
 */

export type FormMessageTone = "error" | "ok";

export interface FormMessageProps {
  tone: FormMessageTone;
  /** The word or two that names the state, as in "Already linked". Shown in uppercase. */
  label?: ReactNode;
  /** So the field it is about can point at it with `aria-describedby`. */
  id?: string;
  className?: string;
  /** The sentence. Sentence case, no exclamation marks. */
  children?: ReactNode;
}

const BOX =
  "eu-form-msg flex flex-wrap items-baseline gap-x-2.5 gap-y-[5px] border-[1.5px] px-3 py-2.5 font-mono text-[13px] leading-[1.4] text-(--eu-ink)";

const BOX_TONE: Record<FormMessageTone, string> = {
  error: "border-(--eu-alert) bg-(--eu-alert-lift)",
  ok: "border-(--eu-mint) bg-(--eu-surface)",
};

const LABEL =
  "font-telop text-xs leading-none font-bold tracking-[0.08em] whitespace-nowrap uppercase";

const LABEL_TONE: Record<FormMessageTone, string> = {
  error: "text-(--eu-ink)",
  ok: "text-(--eu-mint)",
};

export function FormMessage({ tone, label, id, className, children }: FormMessageProps) {
  const classes = `${BOX} ${BOX_TONE[tone]}`;

  return (
    <p
      id={id}
      className={className ? `${classes} ${className}` : classes}
      data-tone={tone}
      // An error interrupts; a confirmation waits its turn.
      role={tone === "error" ? "alert" : "status"}
    >
      {label != null ? <b className={`${LABEL} ${LABEL_TONE[tone]}`}>{label}</b> : null}
      <span className="min-w-0 flex-[1_1_24ch]">{children}</span>
    </p>
  );
}
