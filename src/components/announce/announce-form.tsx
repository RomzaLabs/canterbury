"use client";

import { useActionState, useMemo, useSyncExternalStore } from "react";
import { announce, type AnnounceRefusal } from "@/app/admin/crew-night/actions";
import { ANNOUNCE, REFUSALS } from "@/app/admin/crew-night/content";
import { Button, DatePicker, Field, FormMessage } from "@/components/pnk";
import { prefill, startInstant, zoneName, type Prefill } from "./announce-time";

/**
 * The announce form: the date, the time and Announce. From lg up the three
 * share one row. Below lg they stack, and the button takes the full width.
 *
 * There is no host picker. The host is the admin who presses Announce.
 *
 * What is wrong with a field is said under that field. When the post to
 * Discord failed, no field is wrong, so the message sits above them all.
 */

export interface AnnounceFormViewProps {
  /** The date, the earliest day and the time the form starts with. */
  prefill: Prefill;
  /** The browser's short name for the admin's time zone, such as "PST". */
  zone: string;
  /** Why the last post was refused. */
  refusal?: AnnounceRefusal;
  /** The time as it was typed for the last post, so a refusal keeps it. */
  typedTime?: string;
  /** Starts with the calendar open. For previews. */
  defaultOpen?: boolean;
  /** What the form posts to. */
  action: (form: FormData) => void;
}

export function AnnounceFormView({
  prefill,
  zone,
  refusal,
  typedTime,
  defaultOpen,
  action,
}: AnnounceFormViewProps) {
  const wrong = (field: AnnounceRefusal) => (refusal === field ? REFUSALS[field] : undefined);

  return (
    <form
      action={action}
      className="flex flex-col gap-3 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] lg:items-start lg:gap-3.5"
    >
      {refusal === "discord" ? (
        <FormMessage tone="error" label={REFUSALS.discord.label} className="lg:col-span-full">
          {REFUSALS.discord.text}
        </FormMessage>
      ) : null}
      <DatePicker
        label={ANNOUNCE.date}
        name="date"
        defaultValue={prefill.date}
        min={prefill.min}
        defaultOpen={defaultOpen}
        hint={ANNOUNCE.dateHint}
        error={wrong("past")?.text}
        errorLabel={wrong("past")?.label}
      />
      <Field
        label={ANNOUNCE.time}
        name="time"
        defaultValue={typedTime ?? prefill.time}
        placeholder={ANNOUNCE.timePlaceholder}
        hint={ANNOUNCE.timeHint(zone)}
        error={wrong("time")?.text}
        errorLabel={wrong("time")?.label}
      />
      {/* From lg up the button drops by the height of a label, to line up with the controls. */}
      <div className="lg:pt-5">
        <Button type="submit" variant="primary" className="max-lg:w-full">
          {ANNOUNCE.submit}
        </Button>
      </div>
    </form>
  );
}

/** What the last post came to, and the time typed for it. Empty before the first post. */
interface Posted {
  refusal?: AnnounceRefusal;
  typedTime?: string;
}

/** A text field of the form, or "" when it is missing. */
function text(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
}

/**
 * Posts the form. The browser turns the picked date and the typed time into
 * a UTC instant first, because the server does not know the admin's time
 * zone. A time it cannot read posts no instant, and the action refuses that.
 *
 * It comes back only when the action refuses: an announced night ends on the
 * front page.
 */
async function post(_: Posted, form: FormData): Promise<Posted> {
  const typedTime = text(form, "time");
  form.set("startsAt", startInstant(text(form, "date"), typedTime)?.toISOString() ?? "");

  return { refusal: await announce(form), typedTime };
}

const onServer = () => undefined;
const never = () => () => {};

/**
 * What the browser knows and the server does not, as `useSyncExternalStore`
 * takes it. It wants the same object back each time, so the first reading is
 * kept: the form is prefilled once, when the page opens.
 */
export function browserStart(lastStartsAt: string | undefined) {
  let kept: { prefill: Prefill; zone: string } | undefined;
  return () => {
    const now = new Date();
    kept ??= {
      prefill: prefill(now, lastStartsAt === undefined ? undefined : new Date(lastStartsAt)),
      zone: zoneName(now),
    };
    return kept;
  };
}

/**
 * The form for an admin, prefilled in their own time zone. `lastStartsAt` is
 * the start of the last night as an ISO instant in UTC, or undefined when no
 * night has ever been announced.
 *
 * The server knows neither today's date nor the time zone where the admin is.
 * So its HTML has no form, and the browser draws it when the page hydrates.
 * With JavaScript off there is none, and the screen says why.
 */
export function AnnounceForm({ lastStartsAt }: { lastStartsAt?: string }) {
  const [posted, action] = useActionState(post, {});
  const readStart = useMemo(() => browserStart(lastStartsAt), [lastStartsAt]);
  const start = useSyncExternalStore(never, readStart, onServer);

  if (start === undefined) return null;

  return (
    <AnnounceFormView
      prefill={start.prefill}
      zone={start.zone}
      refusal={posted.refusal}
      typedTime={posted.typedTime}
      action={action}
    />
  );
}
