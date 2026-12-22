/**
 * The Field's look, as class names. Date Picker's button is a Field that
 * opens, so it shares them. They stay inside the kit: the kit's index does
 * not export this file.
 */

/*
 * EVA-UI's stylesheet is not in a cascade layer, so it beats Tailwind's
 * utilities wherever both set a property. Each `!` below marks a value that
 * has to win over `.eu-field` or `.eu-input`.
 */

export const FIELD = "eu-field min-w-0 gap-2!";

/** EVA-UI's input, 44px tall and square, on the surface fill. */
export const INPUT =
  "eu-input m-0 min-h-11 appearance-none rounded-none bg-(--eu-surface)! px-3! py-0! text-[15px]! leading-none! placeholder:text-(--eu-muted) placeholder:opacity-100";
export const INPUT_MONO = "tracking-normal tabular-nums";
export const INPUT_WORDS = "font-telop! tracking-[0.02em]";
/** The border turns gold under the pointer and with the focus outline. */
export const INPUT_VALID = "hover:border-(--eu-accent)! focus-visible:border-(--eu-accent)!";
/** In error the border is a frame line in red, and stays red. */
export const INPUT_INVALID = "border-2! border-(--eu-alert)!";

/** The one muted line under a field. */
export const HINT = "eu-field-hint m-0 font-mono text-[11px] leading-[1.4] text-(--eu-muted)";
