/**
 * Custom beveled 7-segment display modeled after the Evangelion
 * Active Time Remaining (活動限界まで) countdown numerals.
 *
 * Changed from the file EVA-UI ships. That one draws a fixed M:SS:CC readout;
 * this one draws one group of digits of any length, so a clock can be built
 * from groups with a unit under each. It also has no "use client": nothing
 * here needs the browser.
 */

const DIGIT_MAP: Record<string, number> = {
  "0": 0b0111111,
  "1": 0b0000110,
  "2": 0b1011011,
  "3": 0b1001111,
  "4": 0b1100110,
  "5": 0b1101101,
  "6": 0b1111101,
  "7": 0b0000111,
  "8": 0b1111111,
  "9": 0b1101111,
  "-": 0b1000000,
  " ": 0b0000000,
};

const SEG_POLYS: string[] = [
  "8,2 48,2 40,14 16,14",
  "51,5 54,10 54,46 47,49 41,42 42,16",
  "47,51 54,54 54,90 51,95 42,84 41,58",
  "16,86 40,86 48,98 8,98",
  "9,51 15,58 14,84 5,95 2,90 2,54",
  "5,5 14,16 15,42 9,49 2,46 2,10",
  "11,50 18,43 38,43 45,50 38,57 18,57",
];

function SevenSegChar({
  ch,
  x,
  scale = 1,
  yOff = 0,
}: {
  ch: string;
  x: number;
  scale?: number;
  yOff?: number;
}) {
  if (ch === ":") {
    return (
      <g transform={`translate(${x}, ${yOff}) scale(${scale})`}>
        <circle cx={9} cy={31} r={5.2} className="eu-7seg-on" />
        <circle cx={9} cy={69} r={5.2} className="eu-7seg-on" />
      </g>
    );
  }
  if (ch === ".") {
    return (
      <g transform={`translate(${x}, ${yOff}) scale(${scale})`}>
        <circle cx={8} cy={91} r={5.4} className="eu-7seg-on" />
      </g>
    );
  }
  const mask = DIGIT_MAP[ch] ?? 0;
  return (
    <g transform={`translate(${x}, ${yOff}) scale(${scale})`}>
      {SEG_POLYS.map((pts, i) => (
        <polygon
          key={i}
          points={pts}
          className={(mask & (1 << i)) !== 0 ? "eu-7seg-on" : "eu-7seg-off"}
        />
      ))}
    </g>
  );
}

/** How far apart the digits of a group start. A digit is 56 wide. */
const DIGIT_ADVANCE = 64;

/** One group of digits, such as "06". A space draws a digit with nothing lit. */
export function EvaCountdownDigits({
  digits,
  className,
}: {
  digits: string;
  className?: string;
}) {
  const chars = digits.split("");
  return (
    <svg
      viewBox={`0 0 ${chars.length * DIGIT_ADVANCE + 2} 104`}
      className={className}
      data-bloom
      aria-label={digits}
      role="img"
      preserveAspectRatio="xMidYMid meet"
    >
      <g transform="translate(10, 2) skewX(-5)">
        {chars.map((ch, idx) => (
          <SevenSegChar key={idx} ch={ch} x={idx * DIGIT_ADVANCE} />
        ))}
      </g>
    </svg>
  );
}
