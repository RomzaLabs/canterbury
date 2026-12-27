"use client";

import { useActionState, type ReactNode } from "react";
import { pingCrew, type PingResult } from "@/app/actions";
import { CREW_NIGHT } from "@/app/content";
import { Button, FormMessage } from "@/components/pnk";

/**
 * The host's "Ping the crew" button, and what it says after a press. Only the
 * night's host is given it.
 *
 * It is a client component for one reason: a double click must not ping
 * twice. The browser disables the button from the first press, while the post
 * is on its way and after a ping that went out. A reload brings it back, and
 * the host can ping again. The form still posts with JavaScript off, only
 * without that guard.
 *
 * It draws two children of the panel's lower row: the buttons, and under them
 * a message across the row's full width.
 */

export interface PingCrewViewProps {
  /** Whether a ping can go out: someone is in and the night has not started. */
  canPing: boolean;
  /** A press is on its way and Discord has not answered. */
  pending?: boolean;
  /** What the last press came to. Undefined before the first. */
  result?: PingResult;
  /** What the form posts to. */
  action: () => void;
  /** The host's own RSVP button, when they are a member. It comes first. */
  children?: ReactNode;
}

export function PingCrewView({
  canPing,
  pending = false,
  result,
  action,
  children,
}: PingCrewViewProps) {
  const pinged = result?.ok === true;

  return (
    <>
      {/* The design's two buttons, 14px apart. Below lg each takes the full width. */}
      <div className="flex gap-3.5 max-lg:basis-full max-lg:flex-col">
        {children}
        <form action={action}>
          <Button
            type="submit"
            variant="secondary"
            disabled={!canPing || pending || pinged}
            className="max-lg:w-full"
          >
            {CREW_NIGHT.ping}
          </Button>
        </form>
      </div>
      {result === undefined ? null : result.ok ? (
        <FormMessage tone="ok" label={CREW_NIGHT.pinged.label} className="basis-full">
          {CREW_NIGHT.pinged.text(result.count)}
        </FormMessage>
      ) : (
        <FormMessage tone="error" label={CREW_NIGHT.pingFailed.label} className="basis-full">
          {CREW_NIGHT.pingFailed.text}
        </FormMessage>
      )}
    </>
  );
}

/**
 * The button for the host, posting to the ping action. `children` is their
 * RSVP button.
 */
export function PingCrew({ canPing, children }: { canPing: boolean; children?: ReactNode }) {
  const [result, action, pending] = useActionState<PingResult | undefined>(pingCrew, undefined);

  return (
    <PingCrewView canPing={canPing} pending={pending} result={result} action={action}>
      {children}
    </PingCrewView>
  );
}
