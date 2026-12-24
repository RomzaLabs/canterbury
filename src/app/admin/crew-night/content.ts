/**
 * Every word on the announce page, and the label of each way to it. Edit the
 * copy here, not in the components that lay it out.
 */

/** The announce page's address. */
export const ANNOUNCE_URL = "/admin/crew-night";

export const ANNOUNCE = {
  /** What the front page's panel and the admin page call the way here. */
  link: "Announce crew night",
  title: "Admin // Crew night",
  /** The Discord half becomes true when the announcement is posted to Discord. */
  intro:
    "Announce the next crew night. It goes on the front page and to the org channel on Discord, with you as host.",
  frameTitle: "Announce",
  date: "Date",
  dateHint: "Prefilled: 6 days from today.",
  time: "Time",
  /** An example of the format. It shows when no earlier night gives a time. */
  timePlaceholder: "19:00",
  /** `zone` is the browser's short name for its time zone, such as "PST". */
  timeHint: (zone: string) => `Your time, ${zone}.`,
  submit: "Announce",
  note: "A night can’t be edited or cancelled once it is announced. To skip a week, announce nothing.",
  /** In place of the form while a night is current. */
  current: "A crew night is already announced. The next one can be announced when it is over.",
  /** In place of the form with JavaScript off. */
  noScript: "This form needs JavaScript to read your time zone.",
} as const;

/**
 * Why a night was not announced. Each has a label, the word or two that names
 * the state, and a sentence that says what to do next.
 */
export const REFUSALS = {
  /** Under the date: the start is not later than now. */
  past: { label: "Date has passed", text: "Pick a date and time that are still ahead." },
  /** Under the time: it cannot be read. */
  time: { label: "Check the time", text: "Write the time as 19:00, on the 24-hour clock." },
  /** Above the fields: the bot's post to Discord failed, so the night was not kept. */
  discord: {
    label: "Discord not reached",
    text: "Nothing was announced. Press Announce again in a minute.",
  },
} as const;
