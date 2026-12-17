"use client";

import { useSyncExternalStore } from "react";
import { NOT_FOUND } from "@/app/content";

/**
 * The line under the status readout that repeats the address asked for. The
 * line is always there, at one line's height, so nothing moves when the
 * address arrives.
 */
export function RequestedPathView({ path }: { path: string | undefined }) {
  return (
    <p className="min-h-[1.4em] px-3 pb-2 font-mono text-[13px] leading-[1.4] [overflow-wrap:anywhere] text-(--eu-muted)">
      {path === undefined ? null : (
        <>
          {NOT_FOUND.requested} <span className="text-(--eu-ink)">{path}</span>
        </>
      )}
    </p>
  );
}

/** The address does not change while the page is up, so there is nothing to hear. */
const subscribe = () => () => {};
const browserPath = () => window.location.pathname;
const serverPath = () => undefined;

/**
 * The line for the address in the browser. The not-found page is prerendered
 * once for every unknown address, so the server cannot know it: the line is
 * empty in the HTML and fills in when the page hydrates. This is the page's
 * only client-side JavaScript.
 */
export function RequestedPath() {
  return <RequestedPathView path={useSyncExternalStore(subscribe, browserPath, serverPath)} />;
}
