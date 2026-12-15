import Image from "next/image";
import { BADGE_ALT, FOOTER_LINKS, FOOTER_NOTICE } from "@/app/content";

/** Links and the fan-site notice, with the community badge on the right. */
export function Footer() {
  return (
    <footer className="flex flex-wrap items-center gap-x-8 gap-y-2 border-t-2 border-(--eu-accent) px-3.5 pt-2 pb-3.5 lg:px-8">
      <div className="min-w-0 flex-[1_1_320px]">
        <nav aria-label="Links" className="flex flex-wrap gap-x-8">
          {FOOTER_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="font-telop inline-flex min-h-11 items-center text-[15px] leading-none font-bold tracking-[0.08em] whitespace-nowrap text-(--eu-accent) uppercase underline underline-offset-4 hover:text-(--eu-ink)"
            >
              {link.label}
            </a>
          ))}
        </nav>
        <p className="max-w-[100ch] font-mono text-[13px] leading-[1.3] text-(--eu-ink)">
          {FOOTER_NOTICE}
        </p>
      </div>
      <Image src="/MadeByTheCommunity_White.png" alt={BADGE_ALT} width={72} height={72} />
    </footer>
  );
}
