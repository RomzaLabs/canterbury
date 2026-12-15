import { CARD } from "@/app/content";

/** The EVA-UI episode card with a title and a body, no top line and no sub line. */
export function IntroCard() {
  return (
    <article className="eu-episode-card">
      {/* A single child, so the card's space-between leaves the text at the top. */}
      <div className="text-(--eu-ink)">
        <h2 className="font-mincho mt-2.5 text-[34px] leading-[1.15] font-extrabold tracking-[0.02em]">
          {CARD.title}
        </h2>
        <p className="mt-3.5 max-w-[70ch] font-serif text-[15px] leading-[1.65]">{CARD.body}</p>
      </div>
    </article>
  );
}
