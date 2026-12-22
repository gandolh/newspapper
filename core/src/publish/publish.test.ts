import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { randomBytes } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { getDb, type DB } from "../storage/db.js";
import { createPost, findPost, removePost, updatePost } from "../storage/posts.js";
import { recordRender, latestRender, sourceHash } from "../storage/renders.js";
import { publishPost, StaleRenderError } from "./index.js";

let tmpDir: string;
let outputDir: string;
let db: DB;

async function noisyJpeg(width: number, height: number, quality: number): Promise<Buffer> {
  const raw = randomBytes(width * height * 3);
  return sharp(raw, { raw: { width, height, channels: 3 } })
    .jpeg({ quality })
    .toBuffer();
}

beforeEach(async () => {
  tmpDir = mkdtempSync(join(tmpdir(), "np-publish-test-"));
  outputDir = join(tmpDir, "2026-06-10-1");
  db = getDb(join(tmpDir, "test.db"));

  await import("node:fs").then(({ mkdirSync }) => mkdirSync(outputDir, { recursive: true }));
  writeFileSync(join(outputDir, "slide-01.jpg"), await noisyJpeg(200, 200, 100));
  writeFileSync(join(outputDir, "slide-02.jpg"), await noisyJpeg(200, 200, 100));
  writeFileSync(join(outputDir, "caption.txt"), "hello");
});

afterEach(() => {
  db.close();
  rmSync(tmpDir, { recursive: true, force: true });
});

function newPost() {
  return createPost(db, { title: "Post", markup: "<head></head><body></body>" });
}

describe("publishPost", () => {
  it("throws for a post with no post row", async () => {
    await expect(publishPost(db, 9999)).rejects.toThrow(/not found/);
  });

  it("throws for a post that has not been rendered", async () => {
    const post = newPost();
    await expect(publishPost(db, post.id)).rejects.toThrow(/not been rendered/);
  });

  it("re-encodes the slides, flags the render optimized, and publishes the post", async () => {
    const post = newPost();
    recordRender(db, { postId: post.id, outputDir, slideCount: 2, sourceHash: sourceHash(post) });

    const before1 = readFileSync(join(outputDir, "slide-01.jpg"));
    const before2 = readFileSync(join(outputDir, "slide-02.jpg"));

    const result = await publishPost(db, post.id);

    expect(result.reencoded).toBe(2);
    expect(result.render.optimized).toBe(true);
    expect(result.post.status).toBe("published");
    expect(result.post.publishedAt).not.toBeNull();
    expect(findPost(db, post.id)!.status).toBe("published");
    expect(latestRender(db, post.id)!.optimized).toBe(true);

    expect(readFileSync(join(outputDir, "slide-01.jpg")).equals(before1)).toBe(false);
    expect(readFileSync(join(outputDir, "slide-02.jpg")).equals(before2)).toBe(false);
  });

  it("is idempotent: publishing twice never re-encodes and leaves the files byte-identical", async () => {
    const post = newPost();
    recordRender(db, { postId: post.id, outputDir, slideCount: 2, sourceHash: sourceHash(post) });

    const first = await publishPost(db, post.id);
    expect(first.reencoded).toBe(2);

    const afterFirst1 = readFileSync(join(outputDir, "slide-01.jpg"));
    const afterFirst2 = readFileSync(join(outputDir, "slide-02.jpg"));

    const second = await publishPost(db, post.id);
    expect(second.reencoded).toBe(0);

    expect(readFileSync(join(outputDir, "slide-01.jpg")).equals(afterFirst1)).toBe(true);
    expect(readFileSync(join(outputDir, "slide-02.jpg")).equals(afterFirst2)).toBe(true);
  });

  it("makes each slide smaller once when two publishes run at the same time", async () => {
    const post = newPost();
    recordRender(db, { postId: post.id, outputDir, slideCount: 2, sourceHash: sourceHash(post) });
    const smallerOnce = (path: string) => sharp(readFileSync(path)).jpeg({ quality: 85, mozjpeg: true }).toBuffer();
    const expected = [
      await smallerOnce(join(outputDir, "slide-01.jpg")),
      await smallerOnce(join(outputDir, "slide-02.jpg")),
    ];

    const results = await Promise.all([publishPost(db, post.id), publishPost(db, post.id)]);

    expect(results.map((r) => r.reencoded).sort()).toEqual([0, 2]);
    expect(readFileSync(join(outputDir, "slide-01.jpg")).equals(expected[0]!)).toBe(true);
    expect(readFileSync(join(outputDir, "slide-02.jpg")).equals(expected[1]!)).toBe(true);
  });

  it("leaves the first slide as it was when the second can't be read", async () => {
    const post = newPost();
    recordRender(db, { postId: post.id, outputDir, slideCount: 2, sourceHash: sourceHash(post) });
    const before = readFileSync(join(outputDir, "slide-01.jpg"));
    writeFileSync(join(outputDir, "slide-02.jpg"), "not a picture");

    await expect(publishPost(db, post.id)).rejects.toThrow();

    expect(readFileSync(join(outputDir, "slide-01.jpg")).equals(before)).toBe(true);
    expect(latestRender(db, post.id)!.optimized).toBe(false);
    expect(findPost(db, post.id)!.status).toBe("draft");
  });

  it("re-optimizes a fresh render even after the post was already published once", async () => {
    const post = newPost();
    recordRender(db, { postId: post.id, outputDir, slideCount: 2, sourceHash: sourceHash(post) });
    await publishPost(db, post.id);

    const reRenderDir = join(tmpDir, "2026-06-11-1");
    await import("node:fs").then(({ mkdirSync }) => mkdirSync(reRenderDir, { recursive: true }));
    writeFileSync(join(reRenderDir, "slide-01.jpg"), await noisyJpeg(200, 200, 100));
    recordRender(db, { postId: post.id, outputDir: reRenderDir, slideCount: 1, sourceHash: sourceHash(post) });

    const result = await publishPost(db, post.id);
    expect(result.reencoded).toBe(1);
    expect(result.render.outputDir).toBe(reRenderDir);
  });

  it("refuses a render of an older text and leaves its slides as they were", async () => {
    const post = newPost();
    recordRender(db, { postId: post.id, outputDir, slideCount: 2, sourceHash: sourceHash(post) });
    updatePost(db, post.id, { title: "Post", markup: "<head></head><body>edited</body>" });
    const before = readFileSync(join(outputDir, "slide-01.jpg"));

    await expect(publishPost(db, post.id)).rejects.toThrow(StaleRenderError);

    expect(findPost(db, post.id)).toMatchObject({ status: "draft", publishedAt: null });
    expect(readFileSync(join(outputDir, "slide-01.jpg")).equals(before)).toBe(true);
  });

  it("refuses a render that has another theme", async () => {
    const post = newPost();
    recordRender(db, { postId: post.id, outputDir, slideCount: 2, sourceHash: sourceHash(post) });
    updatePost(db, post.id, { title: "Post", markup: post.markup, theme: "warm-industrial-3" });

    await expect(publishPost(db, post.id)).rejects.toThrow(StaleRenderError);
    expect(findPost(db, post.id)!.status).toBe("draft");
  });

  it("refuses a render from before renders remembered their text", async () => {
    const post = newPost();
    recordRender(db, { postId: post.id, outputDir, slideCount: 2 });

    await expect(publishPost(db, post.id)).rejects.toThrow(StaleRenderError);
    expect(findPost(db, post.id)!.status).toBe("draft");
  });

  it("refuses when an edit is saved while the slides are made smaller", async () => {
    const post = newPost();
    recordRender(db, { postId: post.id, outputDir, slideCount: 2, sourceHash: sourceHash(post) });

    const publishing = publishPost(db, post.id);
    updatePost(db, post.id, { title: "Post", markup: "<head></head><body>edited</body>" });
    await expect(publishing).rejects.toThrow(StaleRenderError);

    expect(findPost(db, post.id)).toMatchObject({ status: "draft", publishedAt: null });
  });

  it("says the post is not found when it is deleted while the slides are made smaller", async () => {
    const post = newPost();
    recordRender(db, { postId: post.id, outputDir, slideCount: 2, sourceHash: sourceHash(post) });

    const publishing = publishPost(db, post.id);
    removePost(db, post.id);
    await expect(publishing).rejects.toThrow(`Post ${post.id} not found`);
  });
});
