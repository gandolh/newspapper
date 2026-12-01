import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const uiTypesPath = fileURLToPath(new URL("./types.ts", import.meta.url));
const coreTypesPath = fileURLToPath(new URL("../../../core/src/types.ts", import.meta.url));
const coreScrapePath = fileURLToPath(new URL("../../../core/src/scrape/index.ts", import.meta.url));

const CORE_ONLY = new Set(["Theme", "RenderTemplateOptions"]);

const MIRRORED_FROM_SCRAPE = new Set(["ScrapedArticle"]);

function shapeOf(stmt: ts.Node, sf: ts.SourceFile, printer: ts.Printer): string {
  return printer.printNode(ts.EmitHint.Unspecified, stmt, sf).replace(/"/g, "'").replace(/\s+/g, " ").trim();
}

function exportedDecls(filePath: string): Map<string, string> {
  const source = readFileSync(filePath, "utf8");
  const sf = ts.createSourceFile(filePath, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const printer = ts.createPrinter({ removeComments: true });
  const decls = new Map<string, string>();

  for (const stmt of sf.statements) {
    if (!ts.isInterfaceDeclaration(stmt) && !ts.isTypeAliasDeclaration(stmt)) continue;
    const isExported = stmt.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword) ?? false;
    if (!isExported) continue;
    decls.set(stmt.name.text, shapeOf(stmt, sf, printer));
  }
  return decls;
}

describe("ui/src/lib/types.ts mirrors core/src/types.ts", () => {
  const core = exportedDecls(coreTypesPath);
  const ui = exportedDecls(uiTypesPath);
  const uiWithoutScrapeMirrors = new Map([...ui].filter(([name]) => !MIRRORED_FROM_SCRAPE.has(name)));

  it("sanity: parsed real declarations from both files", () => {
    expect(core.size).toBeGreaterThan(5);
    expect(ui.size).toBeGreaterThan(5);
  });

  it("mirrors every core export, except the declared Node-/server-only ones", () => {
    const missing = [...core.keys()].filter((name) => !CORE_ONLY.has(name) && !ui.has(name));
    expect(missing).toEqual([]);
  });

  it("has no exports beyond what core/src/types.ts defines (plus the declared scrape mirror)", () => {
    const extra = [...uiWithoutScrapeMirrors.keys()].filter((name) => !core.has(name));
    expect(extra).toEqual([]);
  });

  it("does not re-declare a Node-/server-only type that should stay out of the mirror", () => {
    const leaked = [...CORE_ONLY].filter((name) => ui.has(name));
    expect(leaked).toEqual([]);
  });

  it("every mirrored declaration has the same shape as its core/src/types.ts counterpart", () => {
    const mismatches: string[] = [];
    for (const [name, uiShape] of uiWithoutScrapeMirrors) {
      const coreShape = core.get(name);
      if (coreShape !== undefined && coreShape !== uiShape) mismatches.push(name);
    }
    expect(mismatches).toEqual([]);
  });
});

describe("ui/src/lib/types.ts ScrapedArticle mirrors core/src/scrape/index.ts", () => {
  const scrape = exportedDecls(coreScrapePath);
  const ui = exportedDecls(uiTypesPath);

  it("ScrapedArticle exists in both and matches shape", () => {
    expect(scrape.has("ScrapedArticle")).toBe(true);
    expect(ui.has("ScrapedArticle")).toBe(true);
    expect(ui.get("ScrapedArticle")).toBe(scrape.get("ScrapedArticle"));
  });
});
