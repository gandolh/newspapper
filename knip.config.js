import preset from "./vendor/house-style/knip.json" with { type: "json" };

export default {
  ...preset,
  ignoreWorkspaces: ["docs"],
  ignoreDependencies: ["domutils"],
  ignore: [...preset.ignore, "design/**"],
  workspaces: { ".": { entry: ["scripts/*.mjs", "e2e/playwright.config.ts"] } },
};
