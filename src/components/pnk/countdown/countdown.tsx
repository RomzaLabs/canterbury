import type { ReactNode } from "react";
import { EvaCountdownDigits } from "@/components/evangelion/seven-seg";

/**
 * Countdown: a seven-segment clock in a chassis. It draws the digits it is
 * given and does no counting of its own. One per screen.
 *
 * - `external`: gold with a mint label. A calm, scheduled clock.
 * - `internal`: red. Something is about to be cancelled.
 *
 * The chassis is EVA-UI's, which EVA-UI ships much larger and with controls.
 * The digits are EVA-UI's seven-segment display.
 *
 * Design system: project/components/Countdown/README.md.
 */

export interface CountdownProps {
  /** One string of digits per group, such as `["06", "22", "31"]`. A space is a digit with nothing lit. */
  groups: string[];
  /** A short word under each group, in the same order. */
  units?: string[];
  /** What the clock counts, such as "Starts in". */
  label?: ReactNode;
  power?: "internal" | "external";
  className?: string;
}

/*
 * EVA-UI's stylesheet is not in a cascade layer, so it beats Tailwind's
 * utilities wherever both set a property. Each `!` below marks a value that
 * has to win over `.eu-countdown-chassis`, `.eu-cd-svg` or the segments.
 */

/** The box: as wide as its digits, on the surface fill. EVA-UI's is full width and black. */
const CHASSIS =
  "eu-countdown-chassis box-border inline-flex w-auto! max-w-none! flex-col gap-2.5 bg-(--eu-surface)! px-3.5 pt-3 pb-3.5";

/**
 * EVA-UI draws the border and the lit segments in `--cd-col`. An unlit
 * segment is the same color, faint, where EVA-UI has a fixed dark red.
 */
const SEGMENTS = "[&_.eu-7seg-off]:fill-(--cd-col)! [&_.eu-7seg-off]:opacity-[0.12]";

const POWER = {
  internal: { chassis: "[--cd-col:var(--eu-alert)]!", label: "text-(--eu-alert)" },
  external: { chassis: "[--cd-col:var(--eu-accent)]!", label: "text-(--eu-mint)" },
} as const;

/** 72px tall, and as wide as its digits need. EVA-UI's fills its column at 108px. */
const DIGITS = "eu-cd-svg block h-[72px]! w-auto!";

/** The two dots between groups, as tall as the digits. */
function Colon() {
  return (
    <svg viewBox="0 0 18 104" className={DIGITS} aria-hidden="true">
      <circle cx={9} cy={33} r={5.2} className="eu-7seg-on" />
      <circle cx={9} cy={71} r={5.2} className="eu-7seg-on" />
    </svg>
  );
}

export function Countdown({ groups, units, label, power = "internal", className }: CountdownProps) {
  const look = POWER[power];

  return (
    <div
      className={[CHASSIS, SEGMENTS, look.chassis, className].filter(Boolean).join(" ")}
      data-power={power}
    >
      {label != null ? (
        <span
          className={`font-telop text-xs leading-none font-bold tracking-[0.08em] uppercase ${look.label}`}
        >
          {label}
        </span>
      ) : null}
      <div className="flex items-start gap-2">
        {groups.flatMap((digits, index) => [
          index > 0 ? <Colon key={`colon-${index}`} /> : null,
          // A clock's groups keep their places, so the place is the key.
          <div key={`group-${index}`} className="flex flex-col items-center gap-2">
            <EvaCountdownDigits digits={digits} className={DIGITS} />
            {units?.[index] ? (
              <span className="font-mono text-[11px] leading-none text-(--eu-muted) uppercase">
                {units[index]}
              </span>
            ) : null}
          </div>,
        ])}
      </div>
    </div>
  );
}
