import js from "@eslint/js";
import { defineConfig } from "eslint/config";
import jsxA11y from "eslint-plugin-jsx-a11y";
import globals from "globals";
// typescript-eslint needs the TypeScript 6 API. The `typescript` alias supplies it while type
// checking and Pi Roam's current toolchain use the `typescript-7` alias where required.
import ts from "typescript-eslint";

import { plugins, sourceRules, toolingRules } from "./eslint.config.base.mjs";

const SOURCE_FILES = ["**/*.{ts,tsx}"];

export default defineConfig(
  {
    ignores: [".worktrees/", "coverage/", "dist/", "node_modules/"],
  },
  js.configs.recommended,
  ts.configs.recommended,
  jsxA11y.flatConfigs.recommended,
  {
    languageOptions: {
      globals: { ...globals.node, ...globals.browser },
    },
  },
  {
    files: SOURCE_FILES,
    plugins,
    rules: {
      ...sourceRules,
      // Filter order, regex catalogs and JSX prop order are meaningful, not alphabetical API.
      "sort-keys": "off",
    },
  },
  {
    files: ["**/*.{js,mjs}"],
    plugins,
    rules: toolingRules,
  },
  {
    files: ["test/**/*.{ts,tsx}"],
    rules: {
      "@typescript-eslint/no-explicit-any": "off",
      // The page harness intentionally replaces its shared page after asynchronous setup.
      "require-atomic-updates": "off",
    },
  },
  {
    // Regex and message catalogs contain long, indivisible literals.
    files: ["contract.ts", "filters.ts", "messages.ts"],
    rules: { "max-len": "off" },
  },
);
