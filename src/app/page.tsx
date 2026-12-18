import { IntroCard } from "@/components/front-page/intro-card";
import { OrgFrame } from "@/components/front-page/org-frame";

// The front page is hand-typed content, and what a link prefetches of it
// stays static. Only the login group in the header reads the session, and it
// renders per request behind its own <Suspense>. "navigation" would forbid
// even that. The build guard is Cache Components: a cookie or a database read
// outside <Suspense> fails the build.
export const ensureStatic = "prefetch";

export default function Home() {
  return (
    <main className="flex flex-1 items-center justify-center p-3.5 lg:p-8">
      <div className="grid w-full max-w-[1136px] grid-cols-1 gap-3.5 lg:grid-cols-2">
        <IntroCard />
        <OrgFrame />
      </div>
    </main>
  );
}
