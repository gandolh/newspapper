import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { compile, parse, WZD_SAMPLES } from "@newspapper/core/wizard";
import { renderTemplate, type Theme, type TNode } from "@newspapper/core/templates";
import { probeChromium, type ChromiumGuard } from "../../../../../core/src/render/test-support/chromium.js";
import { openPreviewPage, SLIDE_FONTS, type PreviewPage } from "./test-support/previewPage.js";

const theme = JSON.parse(
  readFileSync(new URL("../../../../../assets/design-systems/warm-industrial-1.json", import.meta.url), "utf8"),
) as Theme;

let chromium: ChromiumGuard;
let page: PreviewPage["page"] | null = null;
let pageErrors: string[] = [];

beforeAll(async () => {
  chromium = await probeChromium("previewParity.chromium.test", "that the preview canvas matches the render");
  if (!chromium.available) return;
  ({ page, errors: pageErrors } = await openPreviewPage());
}, 120_000);

afterAll(async () => {
  await page?.close();
  await chromium.close();
});

const PROPS = [
  "fontFamily",
  "fontWeight",
  "lineHeight",
  "letterSpacing",
  "boxSizing",
  "marginTop",
  "marginRight",
  "marginBottom",
  "marginLeft",
  "paddingTop",
  "paddingRight",
  "paddingBottom",
  "paddingLeft",
] as const;

interface NodeFacts {
  rect: [number, number, number, number];
  style: Record<string, string>;
}

async function differences(slideTree: TNode, referenceHtml: string): Promise<string[]> {
  return page!.evaluate(
    async ({ slide, theme, html, props }) => {
      window.Harness.mountCanvas(slide, theme);
      document.getElementById("ref")?.remove();
      const frame = document.createElement("iframe");
      frame.id = "ref";
      frame.style.cssText = "position:absolute;left:0;top:1100px;width:1080px;height:1080px;border:0";
      document.body.append(frame);
      await new Promise<void>((resolve) => {
        frame.addEventListener("load", () => resolve(), { once: true });
        frame.srcdoc = html;
      });
      const refDoc = frame.contentDocument!;
      await Promise.all([document.fonts.ready, refDoc.fonts.ready]);

      const facts = (root: Element): NodeFacts[] => {
        const base = root.getBoundingClientRect();
        return [root, ...root.querySelectorAll("div")].map((el) => {
          const r = el.getBoundingClientRect();
          const cs = (el.ownerDocument.defaultView as Window).getComputedStyle(el) as unknown as Record<string, string>;
          const style: Record<string, string> = {};
          for (const p of props) {
            const value = cs[p] ?? "";
            style[p] = p === "fontFamily" ? (value.split(",")[0] ?? "").trim() : value;
          }
          return { rect: [r.left - base.left, r.top - base.top, r.width, r.height], style };
        });
      };
      const canvas = document.getElementById("host")!.firstElementChild!.firstElementChild!;
      const preview = facts(canvas);
      const render = facts(refDoc.body.firstElementChild!);
      const out: string[] = [];
      if (preview.length !== render.length) out.push(`node count: preview ${preview.length}, render ${render.length}`);
      for (let i = 0; i < Math.min(preview.length, render.length); i++) {
        const a = preview[i]!;
        const b = render[i]!;
        a.rect.forEach((v, k) => {
          if (Math.abs(v - b.rect[k]!) > 0.01) out.push(`node ${i}: rect[${k}] preview ${v}, render ${b.rect[k]}`);
        });
        for (const p of props) {
          if (a.style[p] !== b.style[p]) out.push(`node ${i}: ${p} preview "${a.style[p]}", render "${b.style[p]}"`);
        }
      }
      return out;
    },
    { slide: slideTree, theme, html: referenceHtml, props: [...PROPS] },
  );
}

const ADDRESS = `https://news.example.test/${"nighttrams".repeat(12)}`;

const LONG_WORDS = {
  name: "words longer than their line",
  source: `<head><title>T</title></head><body>
<Slide><Heading size="xl">Neconstituționalitate</Heading></Slide>
<Slide><Quote by="${ADDRESS}">${ADDRESS}</Quote></Slide>
<Slide><List><Item>${ADDRESS}</Item></List></Slide>
<Slide><Row><Text>${ADDRESS}</Text><Stack><Text>${ADDRESS}</Text></Stack></Row></Slide>
</body>`,
};

const cases = [...WZD_SAMPLES.filter((s) => s.clean), LONG_WORDS].flatMap((sample) => {
  const doc = parse(sample.source).doc;
  const { slides } = compile(doc, theme);
  return slides.map((slide, i) => ({
    name: `${sample.name} / slide ${i + 1}`,
    slide,
    html: renderTemplate(slide, {}, theme, {
      index: i + 1,
      total: slides.length,
      fontBaseUrl: SLIDE_FONTS,
    }),
  }));
});

async function wordsEnd(): Promise<{ preview: number; render: number }> {
  return page!.evaluate(() => {
    const endOfWords = (slide: Element): number => {
      const texts = slide.ownerDocument.createTreeWalker(slide, NodeFilter.SHOW_TEXT);
      const ends: number[] = [];
      while (texts.nextNode()) {
        const range = slide.ownerDocument.createRange();
        range.selectNodeContents(texts.currentNode);
        ends.push(range.getBoundingClientRect().right);
      }
      return Math.max(...ends) - slide.getBoundingClientRect().left;
    };
    const canvas = document.getElementById("host")!.firstElementChild!.firstElementChild!;
    const frame = document.querySelector<HTMLIFrameElement>("#ref")!;
    return { preview: endOfWords(canvas), render: endOfWords(frame.contentDocument!.body.firstElementChild!) };
  });
}

async function canvasFacts(): Promise<string> {
  return page!.evaluate(() => {
    const canvas = document.getElementById("host")!.firstElementChild!.firstElementChild!;
    const props = [
      "color",
      "backgroundColor",
      "fontFamily",
      "fontWeight",
      "lineHeight",
      "letterSpacing",
      "borderTopColor",
    ];
    return JSON.stringify(
      [canvas, ...canvas.querySelectorAll("div")].map((el) => {
        const cs = getComputedStyle(el) as unknown as Record<string, string>;
        const r = el.getBoundingClientRect();
        return { rect: [r.left, r.top, r.width, r.height], style: props.map((p) => cs[p]) };
      }),
    );
  });
}

describe("the preview canvas matches the render", () => {
  it("has slides to compare", () => {
    expect(cases.length).toBeGreaterThan(5);
  });

  for (const c of cases) {
    it(`${c.name}`, async (ctx) => {
      if (!chromium.orSkip((note) => ctx.skip(note))) return;
      expect(await differences(c.slide, c.html)).toEqual([]);
      expect(pageErrors).toEqual([]);
    });
  }

  it("a word longer than its line ends inside the slide's margin in both", async (ctx) => {
    if (!chromium.orSkip((note) => ctx.skip(note))) return;
    const long = cases.filter((c) => c.name.startsWith(LONG_WORDS.name));
    expect(long).toHaveLength(4);
    for (const c of long) {
      expect(await differences(c.slide, c.html)).toEqual([]);
      const end = await wordsEnd();
      expect(end.preview).toBeLessThanOrEqual(1000);
      expect(end.render).toBeLessThanOrEqual(1000);
    }
  });

  it("control: a global rule reaching the canvas makes the comparison fail", async (ctx) => {
    if (!chromium.orSkip((note) => ctx.skip(note))) return;
    const sample = cases.find((c) => c.name.startsWith("list"))!;
    const style = await page!.addStyleTag({ content: "div { padding-top: 2px }" });
    try {
      const found = await differences(sample.slide, sample.html);
      expect(found.length).toBeGreaterThan(0);
      expect(found.some((line) => line.includes("paddingTop"))).toBe(true);
    } finally {
      await style.evaluate((el) => (el as Element).remove());
    }
    expect(await differences(sample.slide, sample.html)).toEqual([]);
  });
});

describe("the slide canvas does not follow the Light / Dark / System switch", () => {
  it("computes the same colours, fonts and boxes in dark as in light, and still matches the render", async (ctx) => {
    if (!chromium.orSkip((note) => ctx.skip(note))) return;
    const sample = cases.find((c) => c.name.startsWith("two columns"))!;
    await page!.evaluate(() => (document.documentElement.dataset["theme"] = "light"));
    expect(await differences(sample.slide, sample.html)).toEqual([]);
    const light = await canvasFacts();
    expect(light.length).toBeGreaterThan(100);

    await page!.evaluate(() => (document.documentElement.dataset["theme"] = "dark"));
    try {
      const board = await page!.evaluate(() => getComputedStyle(document.body).backgroundColor);
      expect(board).toBe("rgb(18, 19, 21)");
      expect(await canvasFacts()).toBe(light);
      expect(await differences(sample.slide, sample.html)).toEqual([]);
    } finally {
      await page!.evaluate(() => (document.documentElement.dataset["theme"] = "light"));
    }
  });
});
