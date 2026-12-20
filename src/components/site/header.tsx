import Image from "next/image";
import { Suspense } from "react";
import { HEADER } from "@/app/content";
import { Button } from "@/components/pnk";
import { LoginGroup, LoginGroupFallback } from "./login-group";

/**
 * Logo, name, login group and ship. Below lg the name drops to its own row
 * under the logo and the ship, and the login group to a row under the name.
 *
 * The logo and the name are each a link to the home page. They are two links
 * because below lg they sit on different rows, with the ship between them.
 *
 * The login group is the one part that reads the request, so it alone waits
 * behind <Suspense>. The rest is in the prerendered shell.
 */
export function Header() {
  return (
    <header className="flex flex-wrap items-center gap-x-5 gap-y-3.5 border-b-2 border-(--eu-accent) p-3.5 lg:px-8">
      <Button variant="plain" href="/">
        <Image
          src="/pnk-logo.png"
          alt={HEADER.logoAlt}
          width={77}
          height={64}
          className="h-16 w-auto"
        />
      </Button>
      <div className="order-last min-w-0 basis-full lg:order-none lg:flex-1 lg:basis-0">
        <h1 className="font-display text-[44px] leading-none tracking-[0.06em] text-(--eu-ink) uppercase">
          <Button variant="plain" href="/">
            {HEADER.name}
          </Button>
        </h1>
        <span className="eu-field-label mt-2 block">{HEADER.label}</span>
      </div>
      <Suspense fallback={<LoginGroupFallback />}>
        <LoginGroup />
      </Suspense>
      <Image
        src="/starfarergemini-1849873681.png"
        alt=""
        width={100}
        height={64}
        className="motion-safe:animate-ship-hover ml-auto h-16 w-auto"
      />
    </header>
  );
}
