import { Header } from "@/components/front-page/header";
import { IntroCard } from "@/components/front-page/intro-card";
import { OrgFrame } from "@/components/front-page/org-frame";

// The front page is hand-typed content. This fails the build if the route
// ever needs a request to render.
export const ensureStatic = "navigation";

export default function Home() {
  return (
    <>
      <Header />
      <main className="flex flex-1 items-center justify-center p-3.5 lg:p-8">
        <div className="grid w-full max-w-[1136px] grid-cols-1 gap-3.5 lg:grid-cols-2">
          <IntroCard />
          <OrgFrame />
        </div>
      </main>
      <footer className="border-t-2 border-(--eu-accent) px-3.5 pt-2 pb-3.5 lg:px-8" />
    </>
  );
}
