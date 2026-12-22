import path from "node:path";
import { ESLint } from "eslint";
import { describe, expect, it } from "vitest";

/**
 * The lint rule that keeps the kit's EVA-UI classes inside the kit. Each case
 * lints a line of source as if it were saved at the given path.
 */

const root = path.resolve(import.meta.dirname, "../../..");
const eslint = new ESLint({ cwd: root });

const KIT_CLASSES = [
  "eu-btn",
  "eu-sync-head",
  "eu-episode-card",
  "eu-input",
  "eu-choice",
  "eu-form-msg",
  "eu-table",
  "eu-countdown-chassis",
  "eu-date",
];

async function lint(file: string, source: string): Promise<string[]> {
  const [result] = await eslint.lintText(`${source}\n`, { filePath: path.join(root, file) });
  return result.messages.map((message) => message.message);
}

const withClass = (classes: string) =>
  `export const Sample = () => <div className="${classes}" />;`;

describe("kit classes outside the kit", { timeout: 30_000 }, () => {
  it.each(KIT_CLASSES)("rejects %s in a page", async (name) => {
    const messages = await lint("src/app/sample/page.tsx", withClass(name));
    expect(messages).toHaveLength(1);
    expect(messages[0]).toContain("src/components/pnk");
  });

  it("rejects one beside other classes", async () => {
    expect(await lint("src/app/sample/page.tsx", withClass("mt-4 eu-btn w-full"))).toHaveLength(1);
  });

  it("rejects one in a template literal", async () => {
    const source = [
      'const extra = "w-full";',
      "export const Sample = () => <div className={`eu-sync-head ${extra}`} />;",
    ].join("\n");
    expect(await lint("src/app/sample/page.tsx", source)).toHaveLength(1);
  });

  it("rejects one in a component that is not part of the kit", async () => {
    const messages = await lint("src/components/site/sample.tsx", withClass("eu-episode-card"));
    expect(messages).toHaveLength(1);
  });

  it.each([
    "eu-input-group",
    "eu-choice-opt",
    "my-eu-btn",
    "eu-field-label",
    "eu-sync",
    "eu-table-wrap",
    "eu-date-cal",
  ])("allows %s, which only looks like one", async (name) => {
    expect(await lint("src/app/sample/page.tsx", withClass(name))).toEqual([]);
  });

  it.each(["src/components/pnk/sample.tsx", "src/components/evangelion/sample.tsx"])(
    "allows them in %s",
    async (file) => {
      expect(await lint(file, withClass(KIT_CLASSES.join(" ")))).toEqual([]);
    },
  );
});
