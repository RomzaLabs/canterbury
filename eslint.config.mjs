import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";

/*
 * The EVA-UI classes that the kit in src/components/pnk wraps: Button, Frame
 * and Card, then Field, Choice and Form Message, then Table, then Countdown,
 * then Date Picker. Matched as a whole class name, so eu-input-group,
 * eu-choice-opt, eu-table-wrap and eu-date-cal are not caught.
 */
const KIT_CLASS = String.raw`(?<![\w-])eu-(btn|sync-head|episode-card|input|choice|form-msg|table|countdown-chassis|date)(?![\w-])`;
const KIT_CLASS_MESSAGE =
  "This EVA-UI class belongs to a kit component. Use the component from src/components/pnk; if it is missing, add it there. See AGENTS.md.";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // A page that writes a kit class has built its own copy of the component.
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/components/pnk/**", "src/components/evangelion/**"],
    rules: {
      "no-restricted-syntax": [
        "error",
        { selector: `Literal[value=/${KIT_CLASS}/]`, message: KIT_CLASS_MESSAGE },
        { selector: `TemplateElement[value.raw=/${KIT_CLASS}/]`, message: KIT_CLASS_MESSAGE },
      ],
    },
  },
  // Turns off the rules that would argue with Prettier. Keep it last.
  prettier,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
