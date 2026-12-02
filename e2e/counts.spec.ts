import { expect, test, type Page } from "@playwright/test";
import { settle, stubApi } from "./fixtures";

async function floor(page: Page): Promise<number> {
  return page.evaluate(() => {
    const bar = document.querySelector("nav[aria-label='Places']");
    const barTop = bar && getComputedStyle(bar).display !== "none" ? bar.getBoundingClientRect().top : Infinity;
    return Math.min(window.innerHeight, barTop);
  });
}

const READER = [
  { width: 1280, height: 800, whole: 8 },
  { width: 390, height: 844, whole: 7 },
  { width: 360, height: 800, whole: 6 },
] as const;

for (const size of READER) {
  test(`reader at ${size.width}x${size.height}: ${size.whole} items are whole above the fold`, async ({ page }) => {
    await page.setViewportSize({ width: size.width, height: size.height });
    await stubApi(page);
    await page.goto("/reader");
    await settle(page);
    const lowest = await floor(page);
    const whole = await page.evaluate((limit) => {
      const rows = Array.from(document.querySelectorAll<HTMLElement>("[data-item-id]"));
      const box = rows[0]?.closest("ul")?.parentElement?.getBoundingClientRect();
      const bottom = Math.min(limit, box && box.bottom > 0 ? box.bottom : limit);
      return rows.filter((row) => {
        const r = row.getBoundingClientRect();
        return r.top >= 0 && r.bottom <= bottom + 0.5;
      }).length;
    }, lowest);
    expect(whole).toBeGreaterThanOrEqual(size.whole);
  });
}

for (const size of [
  { width: 390, height: 844 },
  { width: 360, height: 800 },
]) {
  test(`editor at ${size.width}x${size.height}: slide 1 is whole above the bottom bar, slide 2 starts in the row`, async ({
    page,
  }) => {
    await page.setViewportSize(size);
    await stubApi(page);
    await page.goto("/?post=1");
    await settle(page);
    const lowest = await floor(page);
    const first = await page.getByRole("button", { name: "Slide 1 of 3" }).boundingBox();
    const second = await page.getByRole("button", { name: "Slide 2 of 3" }).boundingBox();
    const slideBottom = await page.evaluate(() => {
      const label = document.querySelector("button[aria-label='Slide 1 of 3']");
      return label?.parentElement?.nextElementSibling?.getBoundingClientRect().bottom ?? 0;
    });
    expect(first).not.toBeNull();
    expect(second).not.toBeNull();
    expect(slideBottom).toBeLessThanOrEqual(lowest);
    expect(second!.y).toBeLessThan(lowest);
  });
}
