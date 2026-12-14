import { ORG_NAME } from "@/core";

export default function Home() {
  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <h1 className="text-(--eu-accent) font-(family-name:--eva-display) text-6xl tracking-wide uppercase">
        {ORG_NAME}
      </h1>
    </main>
  );
}
