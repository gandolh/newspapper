import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import { build, type Plugin, type Rollup } from "vite";
import type { Theme, TNode } from "@newspapper/core/templates";
import { getBrowser } from "../../../../../../core/src/render/browser.js";

type Page = Awaited<ReturnType<Awaited<ReturnType<typeof getBrowser>>["newPage"]>>;

interface PreviewHarness {
  mountCanvas: (slide: TNode, theme: Theme) => void;
  mountPane: (source: string, theme: Theme, height: number) => void;
}

declare global {
  interface Window {
    Harness: PreviewHarness;
  }
}

export interface PreviewPage {
  page: Page;
  errors: string[];
}

export const ORIGIN = "http://preview.test";
export const SLIDE_FONTS = `${ORIGIN}/slide-fonts`;

const here = (rel: string): string => fileURLToPath(new URL(rel, import.meta.url));

const FONT_FOLDERS = [
  ["/fonts/", here("../../../../../public/fonts/")],
  ["/slide-fonts/", here("../../../../../../assets/fonts/")],
] as const;

function entry(): Plugin {
  const id = "virtual:preview-entry";
  return {
    name: "preview-entry",
    resolveId: (source) => (source.endsWith(id) ? "\0" + id : null),
    load: (resolved) =>
      resolved === "\0" + id
        ? `
import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { parse } from '@newspapper/core/wizard';
import ${JSON.stringify(here("../../../../styles/index.css"))};
import { PreviewPane } from ${JSON.stringify(here("../../PreviewPane.tsx"))};
import { compileTraced } from ${JSON.stringify(here("../compileTraced.ts"))};
import { SlideCanvas } from ${JSON.stringify(here("../SlideCanvas.tsx"))};
let root = null;
const noop = () => {};
const gestures = { onSelect: noop, onOpen: noop };
function show(element, height) {
  const host = document.getElementById('host');
  host.style.height = height ? height + 'px' : '';
  if (!root) root = createRoot(host);
  flushSync(() => root.render(element));
}
export function mountCanvas(slide, theme) {
  show(createElement(SlideCanvas, { slide, theme, scale: 1, selectedOffset: null, gestures }));
}
export function mountPane(source, theme, height) {
  const doc = parse(source).doc;
  show(
    createElement(PreviewPane, {
      doc,
      slides: compileTraced(doc, theme).slides,
      theme,
      themeError: null,
      stale: false,
      selectedPath: null,
      onSelectPath: noop,
      gestures,
      onEditSlide: noop,
      onAddSlide: noop,
      onRemoveSlide: noop,
      onNudgeSlide: noop,
    }),
    height,
  );
}
`
        : null,
  };
}

async function bundle(): Promise<{ js: string; css: string }> {
  const result = (await build({
    configFile: false,
    logLevel: "silent",
    root: here("../../../../.."),
    plugins: [tailwindcss(), entry()],
    esbuild: { jsx: "automatic", jsxDev: false },
    resolve: { alias: { "@": here("../../../..") } },
    define: { "process.env.NODE_ENV": '"production"' },
    build: {
      write: false,
      minify: false,
      cssCodeSplit: false,
      lib: { entry: "virtual:preview-entry", formats: ["iife"], name: "Harness", fileName: "harness" },
    },
  })) as Rollup.RollupOutput[];
  const output = result.flatMap((built) => built.output);
  const js = output.find((o): o is Rollup.OutputChunk => o.type === "chunk");
  const css = output
    .filter((o): o is Rollup.OutputAsset => o.type === "asset" && o.fileName.endsWith(".css"))
    .map((o) => String(o.source))
    .join("\n");
  if (!js) throw new Error("vite produced no chunk for the preview");
  if (css.length === 0) throw new Error("the app's stylesheet did not make it into the bundle");
  return { js: js.code, css };
}

let bundled: ReturnType<typeof bundle> | null = null;

export async function openPreviewPage(interReady: Promise<boolean> = Promise.resolve(true)): Promise<PreviewPage> {
  bundled ??= bundle();
  const { js, css } = await bundled;
  const page = await (await getBrowser()).newPage({ viewport: { width: 1200, height: 1200 } });
  const errors: string[] = [];
  await page.route(`${ORIGIN}/**`, async (route) => {
    const path = new URL(route.request().url()).pathname;
    for (const [prefix, folder] of FONT_FOLDERS) {
      if (!path.startsWith(prefix)) continue;
      const served = !path.startsWith("/fonts/Inter") || (await interReady);
      const body = served ? await readFile(folder + path.slice(prefix.length)).catch(() => null) : null;
      return body
        ? route.fulfill({ body, contentType: path.endsWith(".ttf") ? "font/ttf" : "font/woff2" })
        : route.fulfill({ status: 404, body: "" });
    }
    return route.fulfill({
      contentType: "text/html",
      body: '<!doctype html><html><head></head><body><div id="host"></div></body></html>',
    });
  });
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`${ORIGIN}/`);
  await page.addStyleTag({ content: css });
  await page.addScriptTag({ content: js });
  return { page, errors };
}
