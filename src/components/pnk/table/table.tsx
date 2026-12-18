import type { ReactNode } from "react";

/**
 * Table: a hairline grid of rows. Cells are rendered content, so a link or a
 * button goes in as a cell.
 *
 * A table stays a table at every width unless its rows hold controls or it has
 * more than about four columns. For those, `stack` turns each row into a block
 * below lg, one cell to a line, with the first cell leading. It is still one
 * `<table>`: no row is rendered twice, and the header row is hidden from sight
 * only, so it is still read out. Put the cell that names the row first.
 *
 * The roles restate what the elements already are. A browser that drops a
 * table's meaning when its `display` changes then still reads it as a table.
 *
 * The design system's `stack="always"`, for its previews, is not built here.
 *
 * Design system: project/components/Table/README.md.
 */

export interface TableColumn {
  /** Which value of each row this column shows. */
  key: string;
  label: ReactNode;
  /** Share Tech Mono, in the letter case it was typed: for handles, IDs, quantities and times. */
  mono?: boolean;
  align?: "left" | "right";
  /** A quieter cell, in the muted ink. */
  dim?: boolean;
}

export interface TableProps {
  columns: TableColumn[];
  rows: Array<Record<string, ReactNode>>;
  /** Names the table for a screen reader. It is not shown. */
  caption?: string;
  /** Turns each row into a block below lg. */
  stack?: boolean;
  className?: string;
}

/*
 * EVA-UI's stylesheet is not in a cascade layer, so it beats Tailwind's
 * utilities wherever both set a property. Each `!` below marks a value that
 * has to win over `.eu-table` or `.eu-table-wrap`.
 */

const HEAD_CELL = "bg-(--eu-surface)! px-3! py-2.5! whitespace-nowrap uppercase";

const CELL = "px-3! py-2!";
/** Every cell but a mono one: the condensed face, uppercase. */
const CELL_TEXT = "font-telop text-[15px] leading-[1.2] tracking-[0.02em] uppercase";
const CELL_MONO = "eu-td-mono font-mono text-[13px] leading-[1.3] tracking-normal normal-case";

/** What `stack` adds to each element. Every class is for below lg only. */
const STACK = {
  wrap: "max-lg:overflow-x-visible!",
  table: "max-lg:block",
  head: "max-lg:sr-only",
  body: "max-lg:block",
  row: "max-lg:block max-lg:border-t max-lg:border-(--eu-border-soft) max-lg:px-3 max-lg:py-2 max-lg:first:border-t-0",
  cell: "max-lg:block max-lg:border-0! max-lg:px-0! max-lg:py-0.5! max-lg:text-left",
  /** The first cell leads: heavier, or larger when it is mono. */
  lead: "max-lg:first:font-bold max-lg:first:tracking-[0.08em]",
  leadMono: "max-lg:first:text-[15px]",
} as const;

function join(...classes: Array<string | false | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

export function Table({ columns, rows, caption, stack = false, className }: TableProps) {
  return (
    <div
      className={join("eu-table-wrap", stack && STACK.wrap, className)}
      data-stack={stack ? "true" : undefined}
    >
      <table className={join("eu-table", stack && STACK.table)} role="table">
        {caption ? <caption className="sr-only">{caption}</caption> : null}
        <thead className={stack ? STACK.head : undefined} role="rowgroup">
          <tr role="row">
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                role="columnheader"
                className={join(HEAD_CELL, column.align === "right" && "text-right!")}
              >
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className={stack ? STACK.body : undefined} role="rowgroup">
          {rows.map((row, index) => (
            // Rows carry no id of their own, and a table never reorders them in place.
            <tr key={index} className={stack ? STACK.row : undefined} role="row">
              {columns.map((column) => (
                <td
                  key={column.key}
                  role="cell"
                  className={join(
                    CELL,
                    column.mono ? CELL_MONO : CELL_TEXT,
                    column.dim ? "text-(--eu-muted)" : "text-(--eu-ink)",
                    column.align === "right" && "text-right",
                    stack && STACK.cell,
                    stack && (column.mono ? STACK.leadMono : STACK.lead),
                  )}
                >
                  {row[column.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
