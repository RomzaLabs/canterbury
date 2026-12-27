import { Suspense } from "react";
import { CrewNight, CrewNightFallback } from "@/components/front-page/crew-night";
import { HowWeRun } from "@/components/front-page/how-we-run";
import { IntroCard } from "@/components/front-page/intro-card";
import { OrgFrame } from "@/components/front-page/org-frame";

// What a link prefetches of the front page stays static: the hand-typed
// content and the place of each part that is not. Two parts render per
// request, each behind its own <Suspense>: the login group in the header,
// which reads the session, and the crew night panel, which reads the session
// and the database. "navigation" would forbid even those. The build guard is
// Cache Components: a cookie or a database read outside <Suspense> fails the
// build.
export const ensureStatic = "prefetch";

export default function Home() {
  return (
    <main className="flex flex-1 items-center justify-center p-3.5 lg:p-8">
      <div className="grid w-full max-w-[1136px] grid-cols-1 gap-3.5 lg:grid-cols-2">
        <Suspense fallback={<CrewNightFallback />}>
          <CrewNight />
        </Suspense>
        <IntroCard />
        <OrgFrame />
        <HowWeRun />
      </div>
    </main>
  );
}
