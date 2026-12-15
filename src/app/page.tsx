// The front page is hand-typed content. This fails the build if the route
// ever needs a request to render.
export const ensureStatic = "navigation";

export default function Home() {
  return (
    <>
      <header className="border-b-2 border-(--eu-accent) p-3.5 lg:px-8" />
      <main className="flex flex-1 items-center justify-center p-3.5 lg:p-8">
        <div className="grid w-full max-w-[1136px] grid-cols-1 gap-3.5 lg:grid-cols-2" />
      </main>
      <footer className="border-t-2 border-(--eu-accent) px-3.5 pt-2 pb-3.5 lg:px-8" />
    </>
  );
}
