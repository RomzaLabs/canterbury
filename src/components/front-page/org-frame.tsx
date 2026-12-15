import { ORG_FRAME_TITLE, ORG_TILES, type OrgTileId } from "@/app/content";
import { EvaStatTile } from "@/components/evangelion/sync/stat-tile";

/**
 * Where each tile sits. The tiles stay in desktop order in the markup: three
 * columns from lg up, two below it, where the last three move after Activities.
 */
const TILE_LAYOUT: Record<OrgTileId, string> = {
  commitment: "",
  rolePlay: "",
  language: "max-lg:order-1",
  activities: "col-span-2",
  founded: "max-lg:order-1",
  membership: "col-span-2 max-lg:order-1 lg:col-span-3",
};

/** The root and head of EVA-UI's Sync Block around six Stat Tiles. */
export function OrgFrame() {
  return (
    <section className="eu-sync" aria-labelledby="org-frame-title">
      <header className="eu-sync-head">
        <h2
          id="org-frame-title"
          className="font-telop text-[15px] leading-none font-bold tracking-[0.08em] whitespace-nowrap text-(--eu-accent) uppercase"
        >
          {ORG_FRAME_TITLE}
        </h2>
      </header>
      <div className="grid grid-cols-2 p-3.5 lg:grid-cols-3">
        {ORG_TILES.map((tile) => (
          <EvaStatTile
            key={tile.id}
            label={tile.label}
            value={tile.value}
            className={`uppercase ${TILE_LAYOUT[tile.id]}`}
          />
        ))}
      </div>
    </section>
  );
}
