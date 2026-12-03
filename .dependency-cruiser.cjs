const LAYOUT_EDITOR = "^ui/src/components/layout-editor/";

module.exports = {
  extends: "./vendor/house-style/.dependency-cruiser.cjs",
  forbidden: [
    {
      name: "layout-editor-imports-its-list",
      severity: "error",
      comment:
        "The layout editor takes its data through props, so it can leave the app as a package. Its modules import React, @use-gesture/react, core's wizard and templates, the ui primitives, cn, the slide renderer and the two edit modules, nothing else. Its tests may use the app's fixtures.",
      from: { path: LAYOUT_EDITOR, pathNot: "\\.test\\.tsx?$" },
      to: {
        pathNot: [
          LAYOUT_EDITOR,
          "^ui/src/components/ui/",
          "^ui/src/lib/cn\\.ts$",
          "^ui/src/components/editor/preview/",
          "^ui/src/components/editor/(edits|paths)\\.ts$",
          "^core/src/(wizard|templates)/index\\.ts$",
          "(^|/)node_modules/(react|@use-gesture/react)/",
        ],
      },
    },
    {
      name: "layout-editor-through-index",
      severity: "error",
      comment:
        "The app uses the layout editor through its index only, so its insides can change without breaking callers.",
      from: { pathNot: LAYOUT_EDITOR },
      to: { path: LAYOUT_EDITOR, pathNot: `${LAYOUT_EDITOR}index\\.ts$` },
    },
  ],
  options: { tsConfig: { fileName: "ui/tsconfig.json" } },
};
