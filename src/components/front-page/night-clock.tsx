"use client";

import { useMemo, useSyncExternalStore } from "react";
import { CREW_NIGHT } from "@/app/content";
import { EvaStatTile } from "@/components/evangelion/sync/stat-tile";
import { Countdown } from "@/components/pnk";
import {
  clockReading,
  everySecond,
  localWhen,
  type ClockReading,
  type LocalWhen,
} from "./night-time";

/**
 * The top row of the crew night panel: when the night is, who hosts it and
 * the Countdown. From lg up the Countdown sits to the right of the tiles;
 * below lg it sits under them.
 */

/** A digit with nothing lit, for each place, until the browser knows the time. */
const BLANK = ["  ", "  ", "  ", "  "];

/*
 * EVA-UI's stylesheet is not in a cascade layer, so each `!` below marks a
 * value that has to win over it or over the kit's own.
 */

/** An empty value keeps the height of a filled one, so the row does not move when it fills. */
const TILE = "uppercase [&_b]:min-h-[1em]";

/** Below lg the design draws the digits at 42px, so that four groups fit a phone. The kit's are 72px. */
const DIGITS = "max-lg:[&_svg]:h-[42px]!";

export interface NightClockViewProps {
  /** The name the host goes by. */
  host: string;
  /** The start in the viewer's zone. Undefined until the browser fills it in. */
  when: LocalWhen | undefined;
  /** What the Countdown reads. Undefined until the browser fills it in. */
  reading: ClockReading | undefined;
}

export function NightClockView({ host, when, reading }: NightClockViewProps) {
  return (
    <div className="grid grid-cols-1 items-center gap-3.5 lg:grid-cols-[minmax(0,1fr)_auto]">
      <div className="grid min-w-0 grid-cols-2">
        <EvaStatTile
          label={CREW_NIGHT.when}
          value={when?.date ?? ""}
          caption={when?.time ?? ""}
          className={TILE}
        />
        <EvaStatTile label={CREW_NIGHT.host} value={host} caption="" className={TILE} />
      </div>
      <div>
        <Countdown
          power="external"
          label={reading?.started ? CREW_NIGHT.tPlus : CREW_NIGHT.startsIn}
          groups={reading?.groups ?? BLANK}
          units={[...CREW_NIGHT.units]}
          className={DIGITS}
        />
      </div>
    </div>
  );
}

const serverReading = () => undefined;

/**
 * The clock for a night, as `useSyncExternalStore` takes it: a way to read it
 * and a way to hear it tick, once a second. It wants the same object back
 * until something has changed, so a reading is kept until the next one
 * differs from it.
 */
function clockFor(startsAt: Date) {
  let kept: ClockReading | undefined;
  return {
    read(): ClockReading {
      const next = clockReading(startsAt, new Date());
      const same = kept?.started === next.started && kept.groups.join() === next.groups.join();
      if (!same) kept = next;
      return kept ?? next;
    },
    subscribe: (onTick: () => void) => everySecond(startsAt, onTick),
  };
}

/**
 * The row for a night that starts at `startsAt`, an ISO instant in UTC.
 *
 * The server knows neither the viewer's time zone nor, in a prerender, the
 * time. So the HTML has an empty When tile and unlit digits, and the browser
 * fills both in when the page hydrates and moves the digits once a second.
 * With JavaScript off they stay empty.
 * This is the front page's only client-side JavaScript.
 */
export function NightClock({ startsAt, host }: { startsAt: string; host: string }) {
  const start = useMemo(() => new Date(startsAt), [startsAt]);
  const clock = useMemo(() => clockFor(start), [start]);
  const reading = useSyncExternalStore(clock.subscribe, clock.read, serverReading);

  // The reading is only there in the browser, which is where the zone is the viewer's.
  const when = reading === undefined ? undefined : localWhen(start);

  return <NightClockView host={host} when={when} reading={reading} />;
}
