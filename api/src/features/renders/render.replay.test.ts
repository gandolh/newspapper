import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createPost, latestRender, updatePost, type RenderSlidesOptions } from "@newspapper/core";
import { buildTestApp } from "../../testing/buildTestApp.js";
import { db, resetDb } from "../../lib/db.js";
import { signInCookie } from "../../testing/ward.js";

const chromium = vi.hoisted(() => ({ outputRoot: "", running: [] as (() => void)[] }));

vi.mock("@newspapper/core", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@newspapper/core")>()),
  renderSlides: async (_html: string[], options: RenderSlidesOptions) => {
    const dir = mkdtempSync(join(chromium.outputRoot, "run-"));
    await new Promise<void>((finish) => chromium.running.push(finish));
    writeFileSync(join(dir, "slides.json"), JSON.stringify(options.slidesJson));
    return { dir, files: [] };
  },
}));

let tmp: string;
let app: Awaited<ReturnType<typeof buildTestApp>>;

beforeAll(async () => {
  tmp = mkdtempSync(join(tmpdir(), "np-render-replay-"));
  chromium.outputRoot = tmp;
  process.env["NEWSPAPPER_DB_PATH"] = join(tmp, "test.db");
  app = await buildTestApp();
  await app.ready();
});

afterAll(async () => {
  await app.close();
  resetDb();
  delete process.env["NEWSPAPPER_DB_PATH"];
  rmSync(tmp, { recursive: true, force: true });
});

const markup = (title: string) =>
  `<head><title>${title}</title></head><body><Slide><Heading>${title}</Heading></Slide></body>`;

describe("a render that started first ends last", () => {
  let newest = "";

  it("both renders end", async () => {
    const { cookies } = await signInCookie();
    const post = createPost(db(), { title: "May", markup: markup("May") });
    const url = `/api/posts/${post.id}/render`;
    const render = async () => (await app.inject({ method: "POST", url, cookies })).body;

    const first = render();
    await vi.waitFor(() => expect(chromium.running).toHaveLength(1));
    updatePost(db(), post.id, { title: "June", markup: markup("June") });
    const second = render();
    await vi.waitFor(() => expect(chromium.running).toHaveLength(2), { timeout: 5_000 }).catch(() => undefined);

    let ended = 0;
    for (const answer of [first, second]) void answer.finally(() => (ended += 1));
    while (ended < 2) {
      chromium.running.pop()?.();
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    expect(await first).toContain("event: done");
    expect(await second).toContain("event: done");

    const { outputDir } = latestRender(db(), post.id)!;
    newest = (JSON.parse(readFileSync(join(outputDir, "slides.json"), "utf8")) as { title: string }).title;
  }, 15_000);

  it.fails("the newest render has the newest text", () => {
    expect(newest).toBe("June");
  });
});
