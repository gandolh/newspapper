import { afterAll, beforeAll, describe, expect, it } from "vitest";
import sharp from "sharp";
import { htmlToPng } from "../render/screenshot.js";
import { probeChromium, type ChromiumGuard } from "../render/test-support/chromium.js";
import { renderTemplate } from "../templates/index.js";
import { loadTheme } from "../themes/index.js";
import { compileSource } from "./compile.js";

const WORD = "Neconstituționalitate";
const ADDRESS = `https://news.example.test/${"nighttrams".repeat(12)}`;
const SLIDE = 1080;
const PADDING = 80;
const COLUMN_GAP = { from: 530, to: 550 };

let chromium: ChromiumGuard;

beforeAll(async () => {
  chromium = await probeChromium("long-words.test", "that a long word ends inside the slide in the picture");
});

afterAll(async () => {
  await chromium.close();
});

async function inkBetween(markup: string, from: number, to: number): Promise<number> {
  const theme = loadTheme("warm-industrial-1");
  const { slides } = compileSource(`<head><title>T</title></head><body><Slide>${markup}</Slide></body>`, theme);
  const html = renderTemplate(slides[0]!, {}, theme, {
    index: 1,
    total: 1,
    fontBaseUrl: "http://fonts.test/assets/fonts",
  });
  const { data, info } = await sharp(await htmlToPng(html))
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const paper = data[0]!;
  let inked = 0;
  for (let y = 0; y < info.height; y += 1) {
    for (let x = from; x < to; x += 1) {
      if (Math.abs(data[(y * info.width + x) * info.channels]! - paper) > 24) inked += 1;
    }
  }
  return inked;
}

const CASES = [
  { name: "a word in a heading", markup: `<Heading size="xl">${WORD}</Heading>` },
  { name: "an address in a quote", markup: `<Quote by="The Mayor">${ADDRESS}</Quote>` },
  { name: "an address in a list", markup: `<List><Item>${ADDRESS}</Item></List>` },
  { name: "an address in the last column", markup: `<Row><Text>Read it at</Text><Text>${ADDRESS}</Text></Row>` },
];

describe("a word too long for its line goes on to the next one", () => {
  for (const { name, markup } of CASES) {
    it(`${name} leaves the slide's right margin empty`, async (ctx) => {
      if (!chromium.orSkip((note) => ctx.skip(note))) return;
      expect(await inkBetween(markup, PADDING, SLIDE - PADDING)).toBeGreaterThan(500);
      expect(await inkBetween(markup, SLIDE - PADDING, SLIDE)).toBe(0);
    });
  }

  it("an address in one column does not run into the next", async (ctx) => {
    if (!chromium.orSkip((note) => ctx.skip(note))) return;
    const markup = `<Row><Text>${ADDRESS}</Text><Text>Night trams</Text></Row>`;
    expect(await inkBetween(markup, COLUMN_GAP.from, COLUMN_GAP.to)).toBe(0);
  });
});
