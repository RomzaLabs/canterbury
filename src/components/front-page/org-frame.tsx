import { ORG_FRAME_TITLE, ORG_TILES, type OrgTileId } from "@/app/content";
import { EvaStatTile } from "@/components/evangelion/sync/stat-tile";
import { Frame } from "@/components/pnk/frame";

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

/** The organization Frame around six Stat Tiles. */
export function OrgFrame() {
  return (
    <Frame title={ORG_FRAME_TITLE}>
      <div className="grid grid-cols-2 lg:grid-cols-3">
        {ORG_TILES.map((tile) => (
          <EvaStatTile
            key={tile.id}
            label={tile.label}
            value={tile.value}
            className={`uppercase ${TILE_LAYOUT[tile.id]}`}
          />
        ))}
      </div>
    </Frame>
  );
}
