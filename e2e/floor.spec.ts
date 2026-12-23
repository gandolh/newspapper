import { expect, test, type Page } from "@playwright/test";
import { ITEMS, settle, stubApi } from "./fixtures";

async function openLayout(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Slide 1 actions" }).click();
  await page.getByRole("menuitem", { name: "Edit layout" }).click();
  await page.getByRole("dialog").waitFor();
}

const SCREENS = [
  { name: "editor", path: "/?post=1" },
  { name: "editor-layout", path: "/?post=1", prepare: openLayout },
  { name: "posts", path: "/posts" },
  { name: "reader", path: "/reader" },
  { name: "settings", path: "/settings" },
  { name: "login", path: "/login", signedOut: true },
] as const;

async function open(page: Page, screen: (typeof SCREENS)[number]) {
  const stub = await stubApi(page, { signedOut: "signedOut" in screen });
  await page.goto(screen.path);
  await settle(page);
  if ("prepare" in screen) {
    await screen.prepare(page);
    await settle(page);
  }
  return stub;
}

test.describe("focus ring", () => {
  for (const screen of SCREENS) {
    test(`${screen.name}: every Tab stop shows a ring`, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      await open(page, screen);
      const bare: string[] = [];
      const escaped: string[] = [];
      let stops = 0;
      let wrapped = false;
      for (let i = 0; i < 80; i += 1) {
        await page.keyboard.press("Tab");
        await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
        const stop = await page.evaluate(() => {
          const el = document.activeElement ?? document.body;
          const label = `${el.tagName.toLowerCase()} ${el.getAttribute("aria-label") ?? el.textContent?.trim().slice(0, 24) ?? ""}`;
          const dialog = document.querySelector("[role='dialog']");
          if (dialog && !dialog.contains(el)) return { escaped: label };
          if (el === document.body || el.hasAttribute("data-floor-stop")) return null;
          el.setAttribute("data-floor-stop", "");
          const cs = getComputedStyle(el);
          const ring =
            cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) >= 2 && cs.outlineColor !== "rgba(0, 0, 0, 0)";
          return { ring, label };
        });
        if (stop === null) {
          wrapped = true;
          break;
        }
        if (stop.escaped !== undefined) {
          escaped.push(stop.escaped);
          break;
        }
        stops += 1;
        if (!stop.ring) bare.push(stop.label);
      }
      expect(escaped).toEqual([]);
      expect(wrapped).toBe(true);
      expect(stops).toBeGreaterThan(1);
      expect(bare).toEqual([]);
    });
  }
});

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });
  for (const screen of SCREENS) {
    test(`${screen.name}: nothing runs`, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      await open(page, screen);
      await page.waitForTimeout(400);
      const running = await page.evaluate(() => {
        const animations = document
          .getAnimations()
          .filter((a) => a.playState === "running")
          .map((a) => a.id || a.constructor.name);
        const longest = (value: string): number =>
          Math.max(0, ...value.split(",").map((v) => parseFloat(v) * (v.trim().endsWith("ms") ? 1 : 1000)));
        const slow = Array.from(document.querySelectorAll("*")).filter((el) => {
          const cs = getComputedStyle(el);
          return longest(cs.transitionDuration) > 0.1 || longest(cs.animationDuration) > 0.1;
        });
        return { animations, slow: slow.map((el) => el.tagName.toLowerCase()) };
      });
      expect(running).toEqual({ animations: [], slow: [] });
    });
  }
});

test.describe("narrow widths", () => {
  for (const width of [390, 360, 768, 1024, 1100]) {
    for (const screen of SCREENS) {
      test(`${screen.name} at ${width}: no sideways overflow`, async ({ page }) => {
        await page.setViewportSize({ width, height: 800 });
        await open(page, screen);
        const widths = await page.evaluate(() => {
          const dialog = document.querySelector<HTMLElement>("[role='dialog']");
          return {
            scroll: document.documentElement.scrollWidth,
            inner: window.innerWidth,
            dialog: dialog ? dialog.scrollWidth - dialog.clientWidth : 0,
          };
        });
        expect(widths.scroll).toBeLessThanOrEqual(widths.inner);
        expect(widths.dialog).toBeLessThanOrEqual(0);
      });
    }
  }

  for (const width of [390, 1280]) {
    test(`reader at ${width}: a title of 170 letters without a space ends inside the page`, async ({ page }) => {
      const title = "nighttrams".repeat(17);
      const pageWidth = () => page.evaluate(() => document.documentElement.scrollWidth);
      await page.setViewportSize({ width, height: 800 });
      await stubApi(page, { items: ITEMS.map((item) => (item.id === 2 ? { ...item, title } : item)) });
      await page.goto("/reader");
      await settle(page);
      const row = page.getByRole("button", { name: title });
      const words = row.getByText(title);
      await expect(words).toBeVisible();
      expect(await words.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
      expect(await pageWidth()).toBe(width);
      await row.click();
      await expect(page.getByRole("heading", { name: title })).toBeVisible();
      expect(await pageWidth()).toBe(width);
    });
  }
});

test.describe("the palette", () => {
  test("a word in a collapsed group adds its component to the galley", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await stubApi(page);
    await page.goto("/?post=1");
    await settle(page);
    const galley = page.getByRole("textbox", { name: "Wizard markup" });
    const before = (await galley.inputValue()).split("<Kicker>").length;
    await openLayout(page);
    await page.getByRole("button", { name: "Kicker", exact: true }).click();
    await page.getByRole("button", { name: "Done", exact: true }).click();
    await expect.poll(async () => (await galley.inputValue()).split("<Kicker>").length).toBe(before + 1);
  });
});

test.describe("the Light / Dark / System switch", () => {
  test.use({ colorScheme: "dark" });

  test("a first visit is light though the browser asks for dark", async ({ page }) => {
    await open(page, SCREENS[0]);
    expect(await page.evaluate(() => document.documentElement.dataset["theme"])).toBe("light");
  });

  test("Dark, System and Light in Settings change the board and persist", async ({ page }) => {
    await open(page, SCREENS[4]);
    const board = (): Promise<string> => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    const group = page.getByRole("radiogroup", { name: "Appearance" });
    await group.getByRole("radio", { name: "Dark" }).click();
    expect(await page.evaluate(() => document.documentElement.dataset["theme"])).toBe("dark");
    expect(await board()).toBe("rgb(18, 19, 21)");
    await page.reload();
    await settle(page);
    expect(await page.evaluate(() => document.documentElement.dataset["theme"])).toBe("dark");
    await page.getByRole("radiogroup", { name: "Appearance" }).getByRole("radio", { name: "System" }).click();
    expect(await page.evaluate(() => document.documentElement.dataset["theme"])).toBe("dark");
    await page.emulateMedia({ colorScheme: "light" });
    await expect.poll(() => page.evaluate(() => document.documentElement.dataset["theme"])).toBe("light");
    await page.getByRole("radiogroup", { name: "Appearance" }).getByRole("radio", { name: "Light" }).click();
    expect(await board()).toBe("rgb(233, 232, 227)");
  });
});
