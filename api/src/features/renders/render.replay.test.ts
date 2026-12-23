import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createPost, findPost, latestRender, updatePost, type RenderSlidesOptions } from "@newspapper/core";
import { buildTestApp } from "../../testing/buildTestApp.js";
import { db, resetDb } from "../../lib/db.js";
import { signInCookie } from "../../testing/ward.js";

const chromium = vi.hoisted(() => ({ outputRoot: "", running: [] as ((failure?: Error) => void)[] }));

vi.mock("@newspapper/core", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@newspapper/core")>()),
  renderSlides: async (_html: string[], options: RenderSlidesOptions) => {
    const dir = mkdtempSync(join(chromium.outputRoot, "run-"));
    await new Promise<void>((finish, fail) => {
      chromium.running.push((failure) => (failure ? fail(failure) : finish()));
    });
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

describe("an edit is saved while the render runs", () => {
  it("the render counts as older, and Publish refuses it", async () => {
    const { cookies } = await signInCookie();
    const post = createPost(db(), { title: "May", markup: markup("May") });
    const rendering = app.inject({ method: "POST", url: `/api/posts/${post.id}/render`, cookies });
    void rendering.catch(() => undefined);
    await vi.waitFor(() => expect(chromium.running).toHaveLength(1));
    updatePost(db(), post.id, { title: "June", markup: markup("June") });
    chromium.running.pop()!();
    expect((await rendering).body).toContain("event: done");

    const renders = await app.inject({ method: "GET", url: `/api/renders?postId=${post.id}`, cookies });
    expect(renders.json()).toMatchObject([{ postId: post.id, current: false }]);
    const publish = await app.inject({ method: "POST", url: `/api/posts/${post.id}/publish`, cookies });
    expect(publish.statusCode).toBe(409);
    expect(findPost(db(), post.id)!.status).toBe("draft");
  });

  it("without the edit the render is current", async () => {
    const { cookies } = await signInCookie();
    const post = createPost(db(), { title: "May", markup: markup("May"), theme: "warm-industrial-2" });
    const rendering = app.inject({ method: "POST", url: `/api/posts/${post.id}/render`, cookies });
    void rendering.catch(() => undefined);
    await vi.waitFor(() => expect(chromium.running).toHaveLength(1));
    chromium.running.pop()!();
    await rendering;
    expect(latestRender(db(), post.id)!.current).toBe(true);
  });
});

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

  it("the newest render has the newest text", () => {
    expect(newest).toBe("June");
  });
});

describe("renders that wait for each other", () => {
  const start = async (cookies: Record<string, string>, postId: number) => {
    const running = chromium.running.length;
    const body = app.inject({ method: "POST", url: `/api/posts/${postId}/render`, cookies }).then((res) => res.body);
    await vi.waitFor(() => expect(chromium.running).toHaveLength(running + 1), { timeout: 500 }).catch(() => undefined);
    return { body };
  };

  it("a render that fails lets the next one start", async () => {
    const { cookies } = await signInCookie();
    const post = createPost(db(), { title: "May", markup: markup("May") });
    const first = await start(cookies, post.id);
    const second = await start(cookies, post.id);
    expect(chromium.running).toHaveLength(1);
    chromium.running.pop()!(new Error("Chromium went away"));
    const failed = await first.body;
    expect(failed).toContain("The slides couldn't be made. The server's log says why.");
    expect(failed).not.toContain("Chromium went away");
    await vi.waitFor(() => expect(chromium.running).toHaveLength(1));
    chromium.running.pop()!();
    expect(await second.body).toContain("event: done");
  });

  it("a slide that timed out keeps its own sentence", async () => {
    const { cookies } = await signInCookie();
    const post = createPost(db(), { title: "May", markup: markup("May") });
    const render = await start(cookies, post.id);
    const sentence = "Rendering a slide timed out: loading the slide did not finish within 20 s";
    chromium.running.pop()!(Object.assign(new Error(sentence), { name: "RenderTimeoutError" }));
    expect(await render.body).toContain(sentence);
  });

  it("two different posts render side by side", async () => {
    const { cookies } = await signInCookie();
    const may = createPost(db(), { title: "May", markup: markup("May") });
    const june = createPost(db(), { title: "June", markup: markup("June") });
    const first = await start(cookies, may.id);
    const second = await start(cookies, june.id);
    expect(chromium.running).toHaveLength(2);
    chromium.running.splice(0).forEach((finish) => finish());
    expect(await first.body).toContain("event: done");
    expect(await second.body).toContain("event: done");
  });
});
