import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { compile, parse } from "@newspapper/core/wizard";
import { renderTemplate, type Theme } from "@newspapper/core/templates";
import { probeChromium, type ChromiumGuard } from "../../../../../core/src/render/test-support/chromium.js";
import { openPreviewPage, SLIDE_FONTS, type PreviewPage } from "./test-support/previewPage.js";

type Page = PreviewPage["page"];

const theme = JSON.parse(
  readFileSync(new URL("../../../../../assets/design-systems/warm-industrial-1.json", import.meta.url), "utf8"),
) as Theme;

const SENTENCE = "The night tram plan puts a car on the harbour line every twenty minutes after midnight.";
const NINE = `<Text size="lg">${Array(9).fill(SENTENCE).join(" ")}</Text>`;
const ONE = `<Text size="lg">${SENTENCE}</Text>`;
const PICTURE = `<Image src="harbour.jpg" alt="The harbour" size="xl" />`;

const HALF = 700;
const QUARTER = 400;
const EIGHTH = 200;

let chromium: ChromiumGuard;
let shared: PreviewPage | null = null;

beforeAll(async () => {
  chromium = await probeChromium("useCutSlides.chromium.test", "that the preview marks the slides the render cuts");
  if (chromium.available) shared = await openPreviewPage();
}, 120_000);

afterAll(async () => {
  await shared?.page.close();
  await chromium.close();
});

const post = (...slides: string[]): string =>
  `<head><title>T</title></head><body>${slides.map((s) => `<Slide>${s}</Slide>`).join("")}</body>`;

async function show(page: Page, source: string, height = QUARTER, slideTheme = theme): Promise<void> {
  await page.evaluate(
    (props) => {
      window.Harness.mountPane(props.source, props.slideTheme, props.height);
    },
    { source, slideTheme, height },
  );
}

const settled = (page: Page): Promise<unknown> =>
  page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  });

const marks = (page: Page): Promise<string[]> =>
  page.evaluate(() =>
    [...document.querySelectorAll("[data-slide-head]")].map((head) =>
      head.textContent.includes("Text cut off") ? "cut" : "fits",
    ),
  );

const bar = (page: Page): Promise<string> => page.getByRole("status").innerText();

async function inkBelowTheSlide(page: Page, source: string, slideTheme: Theme): Promise<boolean> {
  const { slides } = compile(parse(source).doc, slideTheme);
  const html = renderTemplate(slides[0]!, {}, slideTheme, { index: 1, total: 1, fontBaseUrl: SLIDE_FONTS });
  const reference = await page.context().browser()!.newPage();
  try {
    await reference.setViewportSize({ width: 1080, height: 2400 });
    await reference.route("**/slide-fonts/*", async (route) => {
      const name = new URL(route.request().url()).pathname.split("/").pop()!;
      const file = new URL(`../../../../../assets/fonts/${name}`, import.meta.url);
      await route.fulfill({
        body: readFileSync(file),
        contentType: "font/ttf",
        headers: { "access-control-allow-origin": "*" },
      });
    });
    const below = { x: 0, y: 1081, width: 1080, height: 1300 };
    const blank = await reference.screenshot({ clip: below });
    const [head, frame, slide, ...rest] = html.split("overflow:hidden");
    await reference.setContent([head, frame, [slide, ...rest].join("overflow:hidden")].join("overflow:visible"));
    await reference.evaluate(() => document.fonts.ready.then(() => true));
    return !(await reference.screenshot({ clip: below })).equals(blank);
  } finally {
    await reference.close();
  }
}

describe("a slide whose text the render cuts is marked", () => {
  for (const { scale, height } of [
    { scale: "1 : 2", height: HALF },
    { scale: "1 : 4", height: QUARTER },
    { scale: "1 : 8", height: EIGHTH },
  ]) {
    it(`marks nine long sentences and not one, drawn at ${scale}`, async (ctx) => {
      if (!chromium.orSkip((note) => ctx.skip(note))) return;
      const { page, errors } = shared!;
      await show(page, post(NINE, ONE), height);
      await settled(page);
      expect(await page.getByText(scale, { exact: true }).count()).toBe(1);
      expect(await marks(page)).toEqual(["cut", "fits"]);
      expect(await bar(page)).toBe("Text cut off on 1 slide");
      expect(errors).toEqual([]);
    });
  }

  it("counts the slides, and says nothing when every slide fits", async (ctx) => {
    if (!chromium.orSkip((note) => ctx.skip(note))) return;
    const { page } = shared!;
    await show(page, post(NINE, ONE, NINE));
    await settled(page);
    expect(await bar(page)).toBe("Text cut off on 2 slides");
    await show(page, post(ONE, ONE, ONE));
    await settled(page);
    expect(await marks(page)).toEqual(["fits", "fits", "fits"]);
    expect(await bar(page)).toBe("");
  });

  it("tells the slide's own button that its text is cut", async (ctx) => {
    if (!chromium.orSkip((note) => ctx.skip(note))) return;
    const { page } = shared!;
    await show(page, post(NINE, ONE));
    await settled(page);
    const described = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>("[data-slide-head] > button:first-child")].map((button) => {
        const id = button.getAttribute("aria-describedby");
        return id === null ? null : document.getElementById(id)?.textContent;
      }),
    );
    expect(described).toEqual(["Text cut off", null]);
  });
});

describe("the mark follows the ink, as the render does", () => {
  const at = (px: number): Theme => ({ ...theme, spacing: { ...theme.spacing, lg: `${px}px` } });
  const heading = (words: string): string => `<Spacer size="lg" /><Heading size="xl">${words}</Heading>`;
  const long = Array(6).fill(SENTENCE).join(" ");

  const EDGES = [
    { name: "tails that end above the edge", source: heading("gypsy jug"), px: 830, cut: false },
    { name: "tails that the edge cuts", source: heading("gypsy jug"), px: 858, cut: true },
    { name: "letters without tails that stand on the edge", source: heading("Harbour"), px: 858, cut: false },
    { name: "letters without tails that the edge cuts", source: heading("Harbour"), px: 890, cut: true },
    { name: "a picture at the bottom that gives way", source: `${ONE}${ONE}${PICTURE}`, px: 48, cut: false },
    {
      name: "a picture above text that has no room",
      source: `${NINE}${PICTURE}<Source>Archive</Source>`,
      px: 48,
      cut: true,
    },
    {
      name: "one column longer than the slide",
      source: `<Row><Text>Short</Text><Text>${long}</Text></Row>`,
      px: 48,
      cut: true,
    },
    { name: "columns that fit", source: `<Row><Text>Short</Text><Text>${SENTENCE}</Text></Row>`, px: 48, cut: false },
    { name: "a page number at the bottom", source: "<Heading>gypsy jug</Heading><PageCounter />", px: 48, cut: false },
  ];

  for (const { name, source, px, cut } of EDGES) {
    it(`${name}: ${cut ? "marked" : "not marked"}`, async (ctx) => {
      if (!chromium.orSkip((note) => ctx.skip(note))) return;
      const { page } = shared!;
      expect(await inkBelowTheSlide(page, post(source), at(px))).toBe(cut);
      await show(page, post(source), QUARTER, at(px));
      await settled(page);
      expect(await marks(page)).toEqual([cut ? "cut" : "fits"]);
    });
  }

  it("does not mark a slide that is scrolled out of sight", async (ctx) => {
    if (!chromium.orSkip((note) => ctx.skip(note))) return;
    const { page } = shared!;
    await show(page, post(ONE, ONE, ONE, ONE, ONE, ONE, ONE, ONE));
    await page.getByRole("button", { name: "Add slide" }).scrollIntoViewIfNeeded();
    await show(page, post("<Text> </Text>", ONE, ONE, ONE, ONE, ONE, ONE, NINE));
    await settled(page);
    expect(await marks(page)).toEqual([...Array<string>(7).fill("fits"), "cut"]);
  });
});

describe("the slide's fonts", () => {
  it("waits for a font that loads late, then measures", async (ctx) => {
    if (!chromium.orSkip((note) => ctx.skip(note))) return;
    let arrive = (): void => undefined;
    const inter = new Promise<boolean>((resolve) => {
      arrive = () => resolve(true);
    });
    const { page } = await openPreviewPage(inter);
    try {
      await show(page, post(NINE, ONE));
      await page.waitForTimeout(500);
      expect(await marks(page)).toEqual(["fits", "fits"]);
      arrive();
      await settled(page);
      expect(await marks(page)).toEqual(["cut", "fits"]);
    } finally {
      arrive();
      await page.close();
    }
  });

  it("measures the slide as it is drawn when the font does not load", async (ctx) => {
    if (!chromium.orSkip((note) => ctx.skip(note))) return;
    const { page } = await openPreviewPage(Promise.resolve(false));
    try {
      await show(page, post(NINE, ONE));
      await settled(page);
      expect(await page.evaluate(() => document.fonts.check('800 64px "Inter"'))).toBe(false);
      expect(await marks(page)).toEqual(["cut", "fits"]);
    } finally {
      await page.close();
    }
  });
});

describe("a screen reader", () => {
  it("hears the count when it changes, not on each letter typed", async (ctx) => {
    if (!chromium.orSkip((note) => ctx.skip(note))) return;
    const { page } = shared!;
    await show(page, post(ONE));
    await settled(page);
    await page.evaluate(() => {
      const w = window as unknown as { heard: string[] };
      w.heard = [];
      const region = document.querySelector("[role='status']")!;
      new MutationObserver(() => w.heard.push(region.textContent)).observe(region, {
        childList: true,
        characterData: true,
        subtree: true,
      });
    });
    for (const typed of ["", " A", " Ag", " Aga", " Agai", " Again"]) {
      await show(page, post(`${NINE}<Text>x${typed}</Text>`));
      await settled(page);
    }
    expect(await page.evaluate(() => (window as unknown as { heard: string[] }).heard)).toEqual([
      "Text cut off on 1 slide",
    ]);
  });
});
