import { CARD } from "@/app/content";
import { Card } from "@/components/pnk/card";

/** The blurb: a Card with a title and a body, no top line and no sub line. */
export function IntroCard() {
  return (
    <Card title={CARD.title}>
      <p>{CARD.body}</p>
    </Card>
  );
}
