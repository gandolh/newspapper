import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { chmodSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { inflateRawSync } from "node:zlib";
import sharp from "sharp";
import {
  createPost,
  findPost,
  latestRender,
  listRenders,
  recordRender,
  updatePost,
  type RenderSlidesOptions,
} from "@newspapper/core";
import { publishPost } from "@newspapper/core/publish";
import { buildApp } from "../../app.js";
import { loadConfig } from "../../config.js";
import { buildTestApp } from "../../testing/buildTestApp.js";
import { db, resetDb } from "../../lib/db.js";
import { signInCookie } from "../../testing/ward.js";

const chromium = vi.hoisted(() => ({ outputRoot: "", running: [] as ((failure?: Error) => void)[] }));
const zip = vi.hoisted(() => ({ mayRead: Promise.resolve(), started: 0 }));

vi.mock("@newspapper/core", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@newspapper/core")>()),
  zipRun: async (dir: string) => {
    zip.started += 1;
    await zip.mayRead;
    return (await importOriginal<typeof import("@newspapper/core")>()).zipRun(dir);
  },
  renderSlides: async (_html: string[], options: RenderSlidesOptions) => {
    const dir = mkdtempSync(join(chromium.outputRoot, "run-"));
    options.onFolder?.(dir);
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

describe("the older renders of a post", () => {
  let output: string;
  let cookies: Record<string, string>;
  let outputBefore: string | undefined;

  beforeEach(async () => {
    output = mkdtempSync(join(tmp, "output-"));
    chromium.outputRoot = output;
    outputBefore = process.env["OUTPUT_DIR"];
    process.env["OUTPUT_DIR"] = output;
    ({ cookies } = await signInCookie());
  });

  afterEach(() => {
    chromium.outputRoot = tmp;
    if (outputBefore === undefined) delete process.env["OUTPUT_DIR"];
    else process.env["OUTPUT_DIR"] = outputBefore;
  });

  const newPost = (title: string) => createPost(db(), { title, markup: markup(title) }).id;
  const edit = (id: number, title: string) => updatePost(db(), id, { title, markup: markup(title) });
  const rowFolders = (id: number) => listRenders(db(), id).map(({ outputDir }) => basename(outputDir));
  const folders = () => readdirSync(output).sort();

  async function startRender(id: number, server = app) {
    const running = chromium.running.length;
    const body = server.inject({ method: "POST", url: `/api/posts/${id}/render`, cookies }).then((res) => res.body);
    await vi.waitFor(() => expect(chromium.running).toHaveLength(running + 1));
    return { body, finish: chromium.running.pop()! };
  }

  async function render(id: number, server = app): Promise<string> {
    const { body, finish } = await startRender(id, server);
    finish();
    expect(await body).toMatch(/^event: done$/m);
    return basename(latestRender(db(), id)!.outputDir);
  }

  const exportZip = (id: number) => app.inject({ method: "GET", url: `/api/posts/${id}/export.zip`, cookies });
  const titleIn = (zipped: Buffer) => {
    const name = "slides.json";
    const header = zipped.subarray(zipped.indexOf(name) - 30);
    const start = 30 + name.length + header.readUInt16LE(28);
    const slidesJson = inflateRawSync(header.subarray(start, start + header.readUInt32LE(18)));
    return (JSON.parse(slidesJson.toString()) as { title: string }).title;
  };

  it("go when a render has ended, and the export has the newest text", async () => {
    const post = newPost("May");
    const other = newPost("Another post");
    const others = await render(other);
    await render(post);
    edit(post, "June");
    await render(post);
    edit(post, "July");
    const newest = await render(post);
    expect(folders()).toEqual([others, newest].sort());
    expect(rowFolders(post)).toEqual([newest]);
    expect(rowFolders(other)).toEqual([others]);
    expect(titleIn((await exportZip(post)).rawPayload)).toBe("July");
  });

  it("leave the published one until the post is a draft again", async () => {
    const post = newPost("May");
    const published = await render(post);
    expect((await app.inject({ method: "POST", url: `/api/posts/${post}/publish`, cookies })).statusCode).toBe(200);
    edit(post, "June");
    await render(post);
    const newest = await render(post);
    expect(folders()).toEqual([published, newest].sort());
    expect(rowFolders(post)).toEqual([newest, published]);

    const url = `/api/posts/${post}/status`;
    expect((await app.inject({ method: "PUT", url, cookies, payload: { status: "draft" } })).statusCode).toBe(200);
    const last = await render(post);
    expect(folders()).toEqual([last]);
    expect(rowFolders(post)).toEqual([last]);
  });

  it("leave one that is being published, and its slides are published", async () => {
    const post = newPost("May");
    const used = await render(post);
    const picture = await sharp({ create: { width: 400, height: 400, channels: 3, background: "#884422" } })
      .jpeg()
      .toBuffer();
    for (const name of ["slide-01.jpg", "slide-02.jpg"]) writeFileSync(join(output, used, name), picture);

    const next = await startRender(post);
    const publishing = publishPost(db(), post);
    next.finish();
    expect(await next.body).toContain("event: done");
    expect(await publishing).toMatchObject({ post: { status: "published" }, reencoded: 2 });
    const newest = basename(latestRender(db(), post)!.outputDir);
    expect(folders()).toEqual([newest, used].sort());
    expect(readdirSync(join(output, used)).sort()).toEqual(["slide-01.jpg", "slide-02.jpg", "slides.json"]);
  });

  it("leave one that is being exported, and it goes with the next render", async () => {
    const post = newPost("May");
    const used = await render(post);
    let read!: () => void;
    zip.mayRead = new Promise((resolve) => (read = resolve));
    zip.started = 0;
    const exporting = exportZip(post);
    void exporting.catch(() => undefined);
    await vi.waitFor(() => expect(zip.started).toBe(1));
    edit(post, "June");
    const newer = await render(post);
    expect(folders()).toEqual([used, newer].sort());

    read();
    const file = await exporting;
    expect(file.statusCode).toBe(200);
    expect(titleIn(file.rawPayload)).toBe("May");
    const newest = await render(post);
    expect(folders()).toEqual([newest]);
  });

  it("go one render after the other when two start at the same moment", async () => {
    const post = newPost("May");
    const url = `/api/posts/${post}/render`;
    const answers = [0, 1].map(() => app.inject({ method: "POST", url, cookies }).then((res) => res.body));
    for (let ended = 0; ended < 2; ended += 1) {
      await vi.waitFor(() => expect(chromium.running).toHaveLength(1));
      chromium.running.pop()!();
    }
    for (const body of await Promise.all(answers)) expect(body).toContain("event: done");
    expect(folders()).toEqual([basename(latestRender(db(), post)!.outputDir)]);
    expect(rowFolders(post)).toEqual(folders());
  });

  it("all stay when the render fails", async () => {
    const post = newPost("May");
    for (const name of ["from-before-1", "from-before-2"]) {
      mkdirSync(join(output, name));
      recordRender(db(), { postId: post, outputDir: join(output, name) });
    }
    const { body, finish } = await startRender(post);
    finish(new Error("Chromium went away"));
    expect(await body).toContain("event: error");
    expect(folders()).toEqual(expect.arrayContaining(["from-before-1", "from-before-2"]));
    expect(rowFolders(post)).toEqual(["from-before-2", "from-before-1"]);
  });

  it("stay with their row when the folder can't be removed, and the log says so", async () => {
    const lines: string[] = [];
    const stream = { write: (line: string) => void lines.push(line) };
    const server = await buildApp(loadConfig({}), { server: { logger: { level: "warn", stream } }, wardClient: null });
    const post = newPost("May");
    const locked = await render(post, server);
    chmodSync(join(output, locked), 0o555);
    try {
      const newest = await render(post, server);
      expect(folders()).toEqual([locked, newest].sort());
      expect(rowFolders(post)).toEqual([newest, locked]);
      const [row] = listRenders(db(), post).slice(-1);
      expect(lines.map((line) => JSON.parse(line) as unknown)).toMatchObject([
        { renderId: row!.id, folder: join(output, locked), err: { code: "EACCES" } },
      ]);
    } finally {
      chmodSync(join(output, locked), 0o755);
      await server.close();
    }
  });

  describe("and the post is deleted meanwhile", () => {
    const remove = async (id: number) => {
      const res = await app.inject({ method: "DELETE", url: `/api/posts/${id}`, cookies });
      expect(res.json()).toEqual({ id, deleted: true });
    };

    it("a publish between two slides ends as before, and then the folder goes", async () => {
      const post = newPost("May");
      const other = await render(newPost("Another post"));
      const used = await render(post);
      const picture = await sharp({ create: { width: 40, height: 40, channels: 3, background: "#884422" } })
        .jpeg()
        .toBuffer();
      const slides = ["slide-01.jpg", "slide-02.jpg"].map((name) => join(output, used, name));
      for (const path of slides) writeFileSync(path, picture);

      let goOn!: () => void;
      const mayEncode = new Promise<void>((resolve) => (goOn = resolve));
      const encode = sharp.prototype.toBuffer;
      const encoding = vi.spyOn(sharp.prototype, "toBuffer").mockImplementation(function (
        this: ReturnType<typeof sharp>,
      ) {
        const turn = encoding.mock.calls.length > 1 ? mayEncode : Promise.resolve();
        return turn.then(() => encode.call(this)) as never;
      });
      try {
        const publishing = app.inject({ method: "POST", url: `/api/posts/${post}/publish`, cookies });
        void publishing.catch(() => undefined);
        await vi.waitFor(() => expect(encoding).toHaveBeenCalledTimes(2));
        await remove(post);
        expect(slides.map((path) => readFileSync(path).equals(picture))).toEqual([true, true]);

        goOn();
        const answer = await publishing;
        expect(answer.statusCode).toBe(404);
        expect(answer.json()).toEqual({ error: `Post ${post} not found` });
        expect(folders()).toEqual([other]);
      } finally {
        encoding.mockRestore();
      }
    });

    it("an export ends with its slides, and then the folder goes", async () => {
      const post = newPost("May");
      await render(post);
      let read!: () => void;
      zip.mayRead = new Promise((resolve) => (read = resolve));
      zip.started = 0;
      const exporting = exportZip(post);
      void exporting.catch(() => undefined);
      await vi.waitFor(() => expect(zip.started).toBe(1));
      await remove(post);
      read();
      const file = await exporting;
      expect(file.statusCode).toBe(200);
      expect(titleIn(file.rawPayload)).toBe("May");
      expect(folders()).toEqual([]);
    });

    it("a render ends with the same error, and removes the folder it made", async () => {
      const post = newPost("May");
      const other = await render(newPost("Another post"));
      await render(post);
      const { body, finish } = await startRender(post);
      await remove(post);
      expect(folders()).toHaveLength(2);
      finish();
      const ended = await body;
      expect(ended).toContain("The slides couldn't be made. The server's log says why.");
      expect(ended).not.toContain("event: done");
      await vi.waitFor(() => expect(folders()).toEqual([other]));
    });

    it("a render of another post keeps a folder that the deleted post's row names from before", async () => {
      const post = newPost("May");
      const other = newPost("Another post");
      const { body, finish } = await startRender(other);
      const [made] = folders();
      recordRender(db(), { postId: post, outputDir: join(output, made!) });
      await remove(post);
      expect(folders()).toEqual([made]);
      finish();
      expect(await body).toMatch(/^event: done$/m);
      expect(rowFolders(other)).toEqual([made]);
      expect(folders()).toEqual([made]);
    });

    it("a render that can't be recorded for another reason leaves its folder", async () => {
      const post = newPost("May");
      const { body, finish } = await startRender(post);
      db().exec("CREATE TEMP TRIGGER refuse_row BEFORE INSERT ON renders BEGIN SELECT RAISE(ABORT, 'no'); END");
      try {
        finish();
        expect(await body).toContain("event: error");
      } finally {
        db().exec("DROP TRIGGER refuse_row");
      }
      expect(folders()).toHaveLength(1);
    });
  });
});
