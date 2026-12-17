import { NOT_FOUND } from "@/app/content";
import { EvaStatTile } from "@/components/evangelion/sync/stat-tile";
import { RequestedPath } from "@/components/not-found/requested-path";
import { Button, Card, Frame } from "@/components/pnk";

/*
 * The design system's "odometer" size for a Stat Tile's value: 64px and wider
 * tracking. The installed tile has no size prop, and each `!` has to win over
 * EVA-UI's own sizes, the 32px it sets on narrow screens included.
 */
const ODOMETER = "[&_b]:text-[64px]! [&_b]:tracking-[0.04em]!";

/**
 * What an unknown address gets, and what a page shows when it calls
 * notFound(). It sits in the root layout, so the header and footer are the
 * site's, and it lays out as the front page does: a Card beside a Frame.
 */
export default function NotFound() {
  return (
    <main className="flex flex-1 items-center justify-center p-3.5 lg:p-8">
      <div className="grid w-full max-w-[1136px] grid-cols-1 gap-3.5 lg:grid-cols-2">
        <Card top={NOT_FOUND.top} title={NOT_FOUND.title}>
          <p>{NOT_FOUND.body}</p>
          <div className="mt-5">
            <Button href="/">{NOT_FOUND.back}</Button>
          </div>
        </Card>
        <Frame title={NOT_FOUND.frameTitle}>
          <div className="flex flex-col gap-2">
            <EvaStatTile
              label={NOT_FOUND.statusLabel}
              value={NOT_FOUND.statusValue}
              caption={NOT_FOUND.statusCaption}
              className={`uppercase ${ODOMETER}`}
            />
            <RequestedPath />
          </div>
        </Frame>
      </div>
    </main>
  );
}
