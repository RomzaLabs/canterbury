<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Component kit

Pur N' Kleen's reusable components are in `src/components/pnk`, one folder per component. Each has the name and props it has in the design system, "Pur N' Kleen EVA" (https://claude.ai/artifact/CcgiwR7muzKu8vWPoAmHjk, `project/components/index.d.ts`).

- Before writing markup for a control (a button, a link, a frame, a card, a form field), look in `src/components/pnk` and use the component there.
- Import from the kit's index: `import { Button, Card, Frame } from "@/components/pnk";`.
- If the component is missing, add it to the kit and to the design system. Never build it inside a page.
- A component lives in a folder named after it, in lower case: `card/card.tsx`, its test `card/card.test.tsx` and `card/index.ts`, which exports it. List the folder in `src/components/pnk/index.ts`.
- Components that the EVA-UI registry installs as files (Stat Tile, Status Plate) stay in `src/components/evangelion`. Use them directly.
- A kit component is a Server Component with no client-side JavaScript, unless its control cannot work without it. `DatePicker` is the one client component.
- Style a kit component with Tailwind utilities on its EVA-UI class, with values from the design system's `project/components/bundle.css`.
- EVA-UI's stylesheet is not in a cascade layer, so it beats a Tailwind utility wherever both set a property. Give a utility the `!` modifier when its value has to win.
- `pnpm lint` rejects the kit's EVA-UI classes (`eu-btn`, `eu-sync-head`, `eu-episode-card`, `eu-input`, `eu-choice`, `eu-form-msg`, `eu-table`, `eu-countdown-chassis`, `eu-date`) outside those two folders. When a component joins the kit, add its class to `KIT_CLASS` in `eslint.config.mjs`.
