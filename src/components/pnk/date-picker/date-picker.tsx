"use client";

import { useId, useReducer, useRef, type KeyboardEvent, type ReactNode } from "react";
import { FIELD, HINT, INPUT, INPUT_INVALID, INPUT_MONO, INPUT_VALID } from "../field/classes";
import { FormMessage } from "../form-message";
import {
  canPageBack,
  dayLabel,
  initialPicker,
  monthCells,
  monthTitle,
  pickerReducer,
} from "./calendar";

/**
 * Date Picker: picks one calendar day. Closed, it looks like a Field: an
 * uppercase label and a button that shows the chosen day as `SAT 26 DEC 2026`,
 * with the word Change on the right. Pressed, it opens one month of day
 * buttons directly under itself and the word becomes Close.
 *
 * - Picking a day closes it. Escape closes it without a change.
 * - Days before `min` are dimmed and cannot be picked. Prev is disabled on the
 *   month that holds `min`, so there is no way to page into the past.
 * - The calendar sits in the flow of the form and pushes what is below it
 *   down. It never floats over the form.
 * - Weeks start on Sunday. Month and weekday names are English.
 * - A value is a `YYYY-MM-DD` string: a calendar day with no time zone. It
 *   posts from a hidden input under `name`.
 * - Every control is a real `<button>`, so Tab and Enter work with no key
 *   handling of its own. Only Escape is listened for.
 *
 * An error is read out through `aria-describedby`, which points the button at
 * the message. A button cannot carry `aria-invalid`, as the Field's input does.
 *
 * It is the kit's one client component: opening, paging and picking all need
 * JavaScript. It keeps its own state, so it takes `defaultValue` only.
 * `defaultOpen` starts it open, for a preview or a test.
 *
 * The design system's `value` with `onChange`, `disabled` and the empty "No
 * date" state are not built here: no form uses them yet.
 *
 * It is Pur N' Kleen's own: EVA-UI has no date picker. The label and the
 * button's border are the Field's, and every other value is here.
 *
 * Design system: project/components/DatePicker/README.md.
 */

export interface DatePickerProps {
  label: ReactNode;
  /** The name the chosen day posts under. */
  name: string;
  /** The button's id. One is made up when this is left out. */
  id?: string;
  /** The day chosen to begin with, as `YYYY-MM-DD`. One always is. */
  defaultValue: string;
  /** The earliest day that can be picked, as `YYYY-MM-DD`. */
  min?: string;
  /** Starts with the calendar open. For previews. */
  defaultOpen?: boolean;
  /** One line about the date, as in "Prefilled: 6 days from today." An error takes its place. */
  hint?: ReactNode;
  /** What is wrong and what to do next. It turns the border red. */
  error?: ReactNode;
  /** The word or two that names the error, as in "Date has passed". */
  errorLabel?: ReactNode;
  className?: string;
}

/** The two letters over each column of the calendar. */
const WEEKDAY_HEADS = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];

/*
 * EVA-UI's stylesheet is not in a cascade layer, so it beats Tailwind's
 * utilities wherever both set a property. Each `!` below marks a value that
 * has to win over `.eu-input` or over the shell's focus outline.
 */

const PICKER = `${FIELD} eu-date`;

/** The Field's input as a button: the day on the left and Change or Close on the right. */
const OPENER = `${INPUT} ${INPUT_MONO} eu-date-btn flex cursor-pointer items-center justify-between gap-3 text-left uppercase`;
/** While it is open the border stays gold. */
const OPENER_OPEN = "border-(--eu-accent)!";

const OPENER_WORD =
  "font-telop text-xs leading-none font-bold tracking-[0.08em] text-(--eu-accent)";

/** At most 334px wide: seven 44px columns, the padding and the border. */
const CALENDAR =
  "eu-date-cal box-border w-full max-w-[334px] border-[1.5px] border-(--eu-border) bg-(--eu-surface) px-3 pt-[5px] pb-3";

const MONTH =
  "font-telop text-[13px] leading-none font-bold tracking-[0.08em] text-(--eu-ink) uppercase";

/** Inside the calendar the focus outline sits within the button, so it is not cut off. */
const FOCUS_INSIDE = "focus-visible:-outline-offset-2!";

const PAGER = `eu-date-nav font-telop min-h-11 min-w-11 cursor-pointer text-xs leading-none font-bold tracking-[0.08em] text-(--eu-accent) uppercase enabled:hover:text-(--eu-ink) disabled:cursor-not-allowed disabled:text-(--eu-muted) disabled:opacity-45 ${FOCUS_INSIDE}`;

const WEEKDAY_HEAD =
  "font-telop border-b border-(--eu-border-soft) py-[5px] text-center text-[11px] leading-none font-bold tracking-[0.08em] text-(--eu-muted)";

/** A day: 44px tall, gold when it is the chosen one, dimmed when it cannot be picked. */
const DAY = `eu-date-day min-h-11 cursor-pointer font-mono text-[15px] leading-none text-(--eu-ink) tabular-nums disabled:cursor-not-allowed disabled:text-(--eu-muted) disabled:opacity-45 aria-pressed:bg-(--eu-accent) aria-pressed:text-(--eu-accent-ink) enabled:not-aria-pressed:hover:outline-1 enabled:not-aria-pressed:hover:-outline-offset-1 enabled:not-aria-pressed:hover:outline-(--eu-accent) ${FOCUS_INSIDE}`;

export function DatePicker({
  label,
  name,
  id,
  defaultValue,
  min,
  defaultOpen,
  hint,
  error,
  errorLabel,
  className,
}: DatePickerProps) {
  const ownId = useId();
  const buttonId = id ?? ownId;
  const calendarId = `${buttonId}-cal`;
  const messageId = `${buttonId}-msg`;

  const [{ value, open, view }, dispatch] = useReducer(
    pickerReducer,
    { defaultValue, defaultOpen },
    initialPicker,
  );
  const button = useRef<HTMLButtonElement>(null);

  const invalid = error != null;
  const hinted = !invalid && hint != null;
  const { blanks, days } = monthCells(view, value, min);

  /** The calendar is gone once it closes, so the focus goes back to the button. */
  const backToButton = () => button.current?.focus();

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Escape" || !open) return;
    event.stopPropagation();
    dispatch({ type: "close" });
    backToButton();
  };

  const pick = (day: string) => {
    dispatch({ type: "pick", day });
    backToButton();
  };

  return (
    <div
      className={className ? `${PICKER} ${className}` : PICKER}
      data-invalid={invalid ? "true" : undefined}
      data-open={open ? "true" : undefined}
      onKeyDown={onKeyDown}
    >
      <label className="eu-field-label" htmlFor={buttonId}>
        {label}
      </label>
      <button
        id={buttonId}
        ref={button}
        type="button"
        className={[OPENER, invalid ? INPUT_INVALID : open ? OPENER_OPEN : INPUT_VALID].join(" ")}
        data-mono="true"
        aria-expanded={open}
        aria-controls={calendarId}
        aria-describedby={invalid || hinted ? messageId : undefined}
        onClick={() => dispatch({ type: "toggle" })}
      >
        <span>{dayLabel(value)}</span>
        <b className={OPENER_WORD}>{open ? "Close" : "Change"}</b>
      </button>
      <input type="hidden" name={name} value={value} />
      {open ? (
        <div id={calendarId} className={CALENDAR} role="group" aria-label="Choose a date">
          <div className="flex items-center justify-between">
            <button
              type="button"
              className={PAGER}
              disabled={!canPageBack(view, min)}
              onClick={() => dispatch({ type: "step", by: -1 })}
            >
              Prev
            </button>
            <span className={MONTH} aria-live="polite">
              {monthTitle(view)}
            </span>
            <button
              type="button"
              className={PAGER}
              onClick={() => dispatch({ type: "step", by: 1 })}
            >
              Next
            </button>
          </div>
          <div className="grid grid-cols-7">
            {WEEKDAY_HEADS.map((head) => (
              <span key={head} className={WEEKDAY_HEAD} aria-hidden>
                {head}
              </span>
            ))}
            {Array.from({ length: blanks }, (_, index) => (
              <span key={index} />
            ))}
            {days.map((cell) => (
              <button
                key={cell.day}
                type="button"
                className={DAY}
                disabled={cell.disabled}
                aria-pressed={cell.chosen}
                aria-label={cell.label}
                onClick={() => pick(cell.day)}
              >
                {cell.date}
              </button>
            ))}
          </div>
        </div>
      ) : null}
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
