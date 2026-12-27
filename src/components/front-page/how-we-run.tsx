import { HOW_WE_RUN } from "@/app/content";
import { Frame } from "@/components/pnk";

/**
 * The How we run Frame: a description list, one row per term.
 *
 * A row is a <div> around its <dt> and <dd>, which a <dl> allows, so the pair
 * can share a grid: side by side from lg up, one above the other below it.
 */
export function HowWeRun() {
  return (
    <Frame title={HOW_WE_RUN.title} className="col-span-full min-w-0">
      <dl>
        {HOW_WE_RUN.rows.map((row) => (
          <div
            key={row.term}
            className="grid grid-cols-1 items-baseline gap-[5px] border-t border-(--eu-border-soft) px-2 py-2.5 first:border-t-0 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-5"
          >
            <dt className="eu-field-label">{row.term}</dt>
            <dd className="max-w-[70ch] font-serif text-[15px] leading-[1.65] text-(--eu-ink)">
              {row.text}
            </dd>
          </div>
        ))}
      </dl>
    </Frame>
  );
}
