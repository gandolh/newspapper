import { houseStyle } from "./vendor/house-style/eslint.config.js";

export default [
  ...houseStyle({
    root: import.meta.dirname,
    web: "ui/src",
    tailwind: { css: "ui/src/styles/index.css", order: true },
    server: ["api/src", "core/src"],
    playwright: ["e2e/**/*.spec.ts"],
    env: ["**/config.ts", "e2e/playwright.config.ts", "e2e/shots.spec.ts"],
    console: [
      "api/src/seed.ts",
      "api/src/server.ts",
      "core/src/render/test-support/chromium.ts",
      "core/src/util/logger.ts",
      "ui/src/components/ErrorBoundary.tsx",
    ],
    defaultExports: ["ui/src/proofSheet.ts", "ui/src/proof/KitchenSink.tsx"],
    ignores: ["docs/**", "data/**", "output/**", "uploads/**", ".claude/**"],
  }),
  {
    name: "newspapper/core-reads-env",
    files: ["core/src/**"],
    rules: { "n/no-process-env": "off" },
  },
  {
    name: "newspapper/no-unnecessary-type-assertion-off",
    rules: { "@typescript-eslint/no-unnecessary-type-assertion": "off" },
  },
  {
    name: "newspapper/no-colour-literal-classes",
    files: ["ui/src/**/*.{ts,tsx}"],
    ignores: ["**/*.test.{ts,tsx}"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector:
            "Literal[value=/(?:^|[\\s:])(?:bg|text|border|fill|stroke|ring|outline|shadow|caret|decoration|accent)-\\[(?:#|rgb|hsl|oklch)/]",
          message: "Name a token from @theme (bg-paper, text-graphite), not a colour literal.",
        },
      ],
    },
  },
  {
    name: "newspapper/base-ui-subpaths",
    files: ["ui/src/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [{ name: "@base-ui/react", message: "Import the part's subpath, such as @base-ui/react/dialog." }],
        },
      ],
    },
  },
];
