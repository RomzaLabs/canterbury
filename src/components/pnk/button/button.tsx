import type { HTMLAttributes, ReactNode } from "react";

/**
 * Button: the one control for actions and navigation. It renders an `<a>` when
 * given `href` and a `<button>` otherwise, so a link and an action look the
 * same. Labels are short, words only.
 *
 * - `primary`: the single most important action on a page. At most one a page.
 * - `secondary`: every other action.
 * - `emergency`: an action that removes or voids something.
 * - `link`: the text link, for inline and footer links and quiet row actions.
 * - `plain`: a link around content that has its own look, such as the logo and
 *   the name in the header. It adds nothing to that look.
 *
 * Design system: project/components/Button/README.md.
 */

export type ButtonVariant = "primary" | "secondary" | "emergency" | "link" | "plain";

export interface ButtonProps extends Omit<HTMLAttributes<HTMLElement>, "children"> {
  variant?: ButtonVariant;
  /** Where the Button goes. With it the Button is an `<a>`. */
  href?: string;
  disabled?: boolean;
  /** For a `<button>`. Defaults to `button`, so it never submits a form by accident. */
  type?: "button" | "submit" | "reset";
  children?: ReactNode;
}

/*
 * EVA-UI's stylesheet is not in a cascade layer, so it beats Tailwind's
 * utilities wherever both set a property. Each `!` below marks a value that
 * has to win over `.eu-btn`.
 */

/** EVA-UI's button, at least 44px tall and never glowing. */
const BOXED =
  "eu-btn min-h-11 no-underline [box-shadow:none]! motion-reduce:active:transform-none!";

/** What a boxed variant changes beyond EVA-UI's own `data-variant` styles. */
const BOXED_VARIANT: Record<Exclude<ButtonVariant, "link" | "plain">, string> = {
  primary: "",
  secondary: "",
  // EVA-UI's dark label on a red fill is too faint to read.
  emergency: "bg-(--eu-alert-lift)! text-(--eu-ink)!",
};

/** In place of EVA-UI's 36% opacity, which leaves the label too faint to read. */
const BOXED_DISABLED =
  "cursor-not-allowed! border-(--eu-border)! bg-(--eu-surface-2)! text-(--eu-muted)! opacity-100! filter-none! transform-none!";

/** The text link. EVA-UI has no such variant, so it does not build on `.eu-btn`. */
const LINK =
  "font-telop inline-flex min-h-11 items-center text-[15px] leading-none font-bold tracking-[0.08em] whitespace-nowrap uppercase";
const LINK_ENABLED =
  "cursor-pointer text-(--eu-accent) underline underline-offset-4 hover:text-(--eu-ink)";
const LINK_DISABLED = "cursor-not-allowed text-(--eu-muted)";

function classesFor(variant: ButtonVariant, disabled: boolean): string {
  // Its content keeps the look it has. The shell's focus outline still applies.
  if (variant === "plain") return "";
  if (variant === "link") return `${LINK} ${disabled ? LINK_DISABLED : LINK_ENABLED}`;
  const changes = disabled ? BOXED_DISABLED : BOXED_VARIANT[variant];
  return changes ? `${BOXED} ${changes}` : BOXED;
}

export function Button({
  variant = "secondary",
  href,
  disabled = false,
  type = "button",
  className,
  children,
  ...rest
}: ButtonProps) {
  const classes = classesFor(variant, disabled);
  const shared = {
    ...rest,
    className: [classes, className].filter(Boolean).join(" ") || undefined,
    "data-variant": variant,
  };

  if (href != null) {
    // A link cannot be disabled, so a disabled one loses its href and says so.
    return disabled ? (
      <a {...shared} role="link" aria-disabled="true">
        {children}
      </a>
    ) : (
      <a {...shared} href={href}>
        {children}
      </a>
    );
  }

  return (
    <button {...shared} type={type} disabled={disabled}>
      {children}
    </button>
  );
}
