import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { createPost, deleteUpload, saveUpload, uploadFiles } from "@newspapper/core";

import { buildTestApp } from "../../testing/buildTestApp.js";
import { db, resetDb } from "../../lib/db.js";
import { signInCookie } from "../../testing/ward.js";
import { probeChromium, type ChromiumGuard } from "../../../../core/src/render/test-support/chromium.js";

const repoRoot = resolve(fileURLToPath(new URL(".", import.meta.url)), "../../../..");

let tmp: string;
let app: Awaited<ReturnType<typeof buildTestApp>>;
let session: Record<string, string>;
let chromium: ChromiumGuard;
const createdOutputDirs: string[] = [];

beforeAll(async () => {
  tmp = mkdtempSync(join(tmpdir(), "np-render-route-"));
  process.env["NEWSPAPPER_DB_PATH"] = join(tmp, "test.db");
  process.env["UPLOADS_DIR"] = join(tmp, "uploads");
  chromium = await probeChromium("render route test", "that the render route writes real image pixels");
});

afterAll(async () => {
  await chromium.close();
  resetDb();
  delete process.env["NEWSPAPPER_DB_PATH"];
  delete process.env["UPLOADS_DIR"];
  for (const dir of createdOutputDirs) rmSync(dir, { recursive: true, force: true });
  rmSync(tmp, { recursive: true, force: true });
});

beforeEach(async () => {
  app = await buildTestApp();
  await app.ready();
  session = (await signInCookie()).cookies;
});

afterEach(async () => {
  await app.close();
});

const post = (url: string) => app.inject({ method: "POST", url, cookies: session });

function events(body: string): { event: string; data: unknown }[] {
  return body
    .split("\n\n")
    .filter((block) => block.trim())
    .map((block) => {
      const event = /^event: (.*)$/m.exec(block)?.[1] ?? "message";
      const raw = /^data: (.*)$/m.exec(block)?.[1] ?? "";
      let data: unknown = raw;
      try {
        data = JSON.parse(raw);
      } catch {
        // a bare string
      }
      return { event, data };
    });
}

describe("POST /api/posts/:id/render", () => {
  it("streams progress then done, and an <Image> renders from the upload store", async (ctx) => {
    if (!chromium.orSkip((note) => ctx.skip(note))) return;
    const red = await sharp({
      create: { width: 300, height: 300, channels: 3, background: { r: 255, g: 0, b: 0 } },
    })
      .png()
      .toBuffer();
    const { ref } = await saveUpload(db(), { filename: "red.png", data: red });
    const created = createPost(db(), {
      title: "Red",
      markup: `<head><title>Red</title></head><body><Slide><Image src="${ref}" size="xl" /></Slide></body>`,
    });

    const res = await post(`/api/posts/${created.id}/render`);
    const stream = events(res.body);
    expect(stream.map((e) => e.event)).toEqual(["progress", "done"]);
    const done = stream[1]!.data as { files: string[]; render: Record<string, unknown> };
    expect(done.files).toHaveLength(1);
    expect(Object.keys(done.render)).toEqual(["id", "postId", "slideCount", "optimized", "createdAt"]);
    const file = join(repoRoot, done.files[0]!);
    createdOutputDirs.push(resolve(file, ".."));
    expect(existsSync(file)).toBe(true);

    const { data, info } = await sharp(file).raw().toBuffer({ resolveWithObject: true });
    let redPixels = 0;
    for (let i = 0; i < data.length; i += info.channels) {
      if (data[i]! > 200 && data[i + 1]! < 60 && data[i + 2]! < 60) redPixels += 1;
    }
    expect(redPixels).toBeGreaterThan(10_000);
  });

  it("a missing post is an SSE error", async () => {
    const stream = events((await post("/api/posts/999999/render")).body);
    expect(stream.map((e) => e.event)).toEqual(["error"]);
  });

  it("an unknown theme is an SSE error", async () => {
    const created = createPost(db(), {
      title: "T",
      markup: "<head><title>T</title></head><body><Slide /></body>",
    });
    db().prepare("UPDATE posts SET theme = ? WHERE id = ?").run("no-such-theme", created.id);
    const stream = events((await post(`/api/posts/${created.id}/render`)).body);
    expect(stream.map((e) => e.event)).toEqual(["error"]);
    expect(stream[0]!.data).toEqual({ message: 'Theme not found: "no-such-theme"' });
  });

  it("a post that does not compile is an SSE error, not a render", async () => {
    const created = createPost(db(), {
      title: "T",
      markup: "<head><title>T</title></head><body></body>",
    });
    db().prepare("UPDATE posts SET markup = ? WHERE id = ?").run("<body><Slide>", created.id);
    const stream = events((await post(`/api/posts/${created.id}/render`)).body);
    expect(stream.map((e) => e.event)).toEqual(["error"]);
  });

  it("renders a post dated with slashes into one folder, and keeps the date as written", async (ctx) => {
    if (!chromium.orSkip((note) => ctx.skip(note))) return;
    const created = createPost(db(), {
      title: "Dated",
      markup:
        "<head><title>Dated</title><date>22/12/2026</date></head><body><Slide><Heading>Titlu</Heading></Slide></body>",
    });
    const stream = events((await post(`/api/posts/${created.id}/render`)).body);
    expect(stream.map((e) => e.event)).toEqual(["progress", "done"]);
    const file = join(repoRoot, (stream[1]!.data as { files: string[] }).files[0]!);
    const dir = dirname(file);
    createdOutputDirs.push(dir);
    expect(basename(dir)).toMatch(/^22-12-2026-\d+$/);
    expect(dirname(dir)).toBe(join(repoRoot, "output"));
    const slidesJson = JSON.parse(readFileSync(join(dir, "slides.json"), "utf8")) as { head: { date: string } };
    expect(slidesJson.head.date).toBe("22/12/2026");
  });

  it("a failure it does not know ends with its own sentence, without the server's paths", async () => {
    const notAFolder = join(tmp, "a-file");
    writeFileSync(notAFolder, "");
    process.env["OUTPUT_DIR"] = join(notAFolder, "output");
    try {
      const created = createPost(db(), {
        title: "T",
        markup: "<head><title>T</title></head><body><Slide><Heading>Titlu</Heading></Slide></body>",
      });
      const stream = events((await post(`/api/posts/${created.id}/render`)).body);
      expect(stream).toEqual([
        { event: "error", data: { message: "The slides couldn't be made. The server's log says why." } },
      ]);
    } finally {
      delete process.env["OUTPUT_DIR"];
    }
  });

  describe("a picture that isn't here", () => {
    const upload = async (name: string) => {
      const data = await sharp({ create: { width: 8, height: 8, channels: 3, background: { r: 0, g: 0, b: 0 } } })
        .png()
        .toBuffer();
      return saveUpload(db(), { filename: `${name}.png`, data });
    };
    const slide = (ref: string) => `<Slide><Image src="${ref}" /></Slide>`;
    const renderRefs = async (refs: string[]) => {
      const created = createPost(db(), {
        title: "P",
        markup: `<head><title>P</title></head><body>${refs.map(slide).join("")}</body>`,
      });
      const output = join(tmp, "no-output-yet");
      process.env["OUTPUT_DIR"] = output;
      try {
        const stream = events((await post(`/api/posts/${created.id}/render`)).body);
        expect(existsSync(output)).toBe(false);
        return stream;
      } finally {
        delete process.env["OUTPUT_DIR"];
      }
    };
    const error = (message: string) => [{ event: "error", data: { message } }];

    it("names the slide and the picture that was deleted, before the first slide is made", async () => {
      const [a, b, c] = [await upload("a"), await upload("b"), await upload("c")];
      deleteUpload(db(), c.upload.id);
      expect(await renderRefs([a.ref, b.ref, c.ref])).toEqual(
        error(`Slide 3 uses a picture that isn't here: ${c.ref}. Choose it again, then render.`),
      );
    });

    it("counts a picture whose file is gone as not here", async () => {
      const a = await upload("gone");
      rmSync(uploadFiles(a.upload).served);
      expect(await renderRefs([`/uploads/${a.ref}.png`])).toEqual(
        error(`Slide 1 uses a picture that isn't here: ${a.ref}. Choose it again, then render.`),
      );
    });

    it("names five at once, and says how many more there are", async () => {
      const refs = ["m1", "m2", "m3", "m4", "m5", "m6", "m7"];
      const named = refs.slice(0, 5).map((ref, i) => `Slide ${i + 1} uses a picture that isn't here: ${ref}.`);
      expect(await renderRefs(refs)).toEqual(error(`${named.join(" ")} And 2 more. Choose them again, then render.`));
    });
  });
});
