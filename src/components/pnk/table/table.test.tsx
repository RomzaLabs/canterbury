import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Table, type TableColumn } from "./table";

const COLUMNS: TableColumn[] = [
  { key: "handle", label: "RSI handle", mono: true },
  { key: "name", label: "Discord name" },
  { key: "membership", label: "Membership", dim: true },
  { key: "logs", label: "Logs", mono: true, align: "right" },
];

const ROWS = [
  { name: "Kell Ashgrove", handle: "Ashgrove_Kell", membership: "Main", logs: "12" },
  { name: "Owen Tarkington", handle: "DustyManifest", membership: "Affiliate", logs: "3" },
];

const render = (props: Partial<Parameters<typeof Table>[0]> = {}) =>
  renderToStaticMarkup(<Table columns={COLUMNS} rows={ROWS} {...props} />);

/** The text of every `<th>` or `<td>`, in the order the markup has them. */
const cells = (html: string, tag: "th" | "td") =>
  [...html.matchAll(new RegExp(`<${tag}\\b[^>]*>(.*?)</${tag}>`, "g"))].map((match) => match[1]);

describe("Table", () => {
  it("heads each column with its label, as a column header", () => {
    const html = render();

    expect(cells(html, "th")).toEqual(["RSI handle", "Discord name", "Membership", "Logs"]);
    expect(html.match(/<th [^>]*scope="col"/g)).toHaveLength(4);
  });

  it("lays each row's cells out in the order of the columns, whatever the row's own order", () => {
    expect(cells(render(), "td")).toEqual([
      "Ashgrove_Kell",
      "Kell Ashgrove",
      "Main",
      "12",
      "DustyManifest",
      "Owen Tarkington",
      "Affiliate",
      "3",
    ]);
  });

  it("takes rendered content as a cell", () => {
    const html = render({
      rows: [{ handle: <a href="https://example.com/Ashgrove_Kell">Ashgrove_Kell</a> }],
    });

    expect(html).toMatch(/<td [^>]*><a href="https:\/\/example.com\/Ashgrove_Kell">/);
  });

  it("marks a mono column's cells, which keep their letter case", () => {
    const html = render();

    expect(html.match(/<td [^>]*class="[^"]*\beu-td-mono\b/g)).toHaveLength(4);
    expect(html).toMatch(/<td [^>]*class="[^"]*\bnormal-case\b[^"]*"[^>]*>Ashgrove_Kell/);
    expect(html).toMatch(/<td [^>]*class="[^"]*\buppercase\b[^"]*"[^>]*>Kell Ashgrove/);
  });

  it("aligns a right-aligned column's header and cells to the right", () => {
    const html = render();

    expect(html).toMatch(/<th [^>]*class="[^"]*text-right[^"]*"[^>]*>Logs/);
    expect(html.match(/<td [^>]*class="[^"]*\btext-right\b/g)).toHaveLength(2);
  });

  it("names the table with its caption, out of sight", () => {
    const html = render({ caption: "Members" });

    expect(html).toMatch(/<caption class="sr-only">Members<\/caption>/);
    expect(render()).not.toContain("<caption");
  });

  it("states the table roles, so it is still read as a table when its rows stack", () => {
    const html = render();

    expect(html).toMatch(/<table [^>]*role="table"/);
    expect(html.match(/role="rowgroup"/g)).toHaveLength(2);
    expect(html.match(/role="row"/g)).toHaveLength(3);
    expect(html.match(/role="columnheader"/g)).toHaveLength(4);
    expect(html.match(/role="cell"/g)).toHaveLength(8);
  });

  describe("with stack", () => {
    const html = render({ stack: true });

    it("stacks below lg and not from lg up", () => {
      expect(html).toMatch(/^<div [^>]*data-stack="true"/);
      expect(html).toMatch(/<table [^>]*class="[^"]*\bmax-lg:block\b/);
      expect(html).not.toMatch(/class="[^"]*(?<![\w:-])block\b/);
    });

    it("is still one table, with every row in it once", () => {
      expect(html.match(/<table/g)).toHaveLength(1);
      expect(html.match(/Ashgrove_Kell/g)).toHaveLength(1);
    });

    it("hides the header row from sight only, so it is still read out", () => {
      expect(html).toMatch(/<thead [^>]*class="[^"]*\bmax-lg:sr-only\b/);
      expect(html).not.toMatch(/<thead [^>]*(hidden|aria-hidden)/);
      expect(cells(html, "th")).toHaveLength(4);
    });
  });

  it("stays a table at every width without stack", () => {
    const html = render();

    expect(html).not.toContain("data-stack");
    expect(html).not.toContain("max-lg:");
  });
});
