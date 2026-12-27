"use client";

import { useActionState } from "react";
import { cancel, type CancelRefusal } from "@/app/admin/crew-night/actions";
import { CANCEL } from "@/app/admin/crew-night/content";
import { Button, FormMessage } from "@/components/pnk";

/**
 * What the announce frame holds while a night is current: a sentence that
 * says so, "Cancel crew night", and under a hairline what cancelling removes.
 * From lg up the sentence and the button share one row. Below lg they stack,
 * and the button takes the full width.
 *
 * One press cancels. There is no confirm step.
 *
 * It is a client component so that a press Discord did not take can say so
 * here, above the row. The form still posts with JavaScript off.
 */

export interface CancelNightViewProps {
  /** Why the last press was refused. */
  refusal?: CancelRefusal;
  /** What the form posts to. */
  action: () => void;
}

export function CancelNightView({ refusal, action }: CancelNightViewProps) {
  return (
    <div className="flex flex-col gap-3.5">
      {refusal === "discord" ? (
        <FormMessage tone="error" label={CANCEL.failed.label}>
          {CANCEL.failed.text}
        </FormMessage>
      ) : null}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between lg:gap-5">
        <p className="min-w-0 font-mono text-[13px] leading-[1.4] text-(--eu-ink)">
          {CANCEL.current}
        </p>
        <form action={action}>
          <Button type="submit" variant="emergency" className="max-lg:w-full">
            {CANCEL.submit}
          </Button>
        </form>
      </div>
      <p className="border-t border-(--eu-border-soft) pt-2.5 font-mono text-[13px] leading-[1.4] text-(--eu-muted)">
        {CANCEL.note}
      </p>
    </div>
  );
}

/** The control for an admin, posting to the cancel action. */
export function CancelNight() {
  const [refusal, action] = useActionState<CancelRefusal | undefined>(cancel, undefined);

  return <CancelNightView refusal={refusal} action={action} />;
}
