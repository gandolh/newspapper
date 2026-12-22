import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { randomBytes } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setImmediate as nextTurn } from "node:timers/promises";
import sharp from "sharp";
import { getDb, type DB } from "../storage/db.js";
import { createPost, findPost, updatePost } from "../storage/posts.js";
import { recordRender, sourceHash } from "../storage/renders.js";
import type { Post } from "../types.js";
import { publishPost } from "./index.js";

let dir: string;
let db: DB;
let jpeg: Buffer;

const slide = (n: number) => join(dir, `slide-0${n}.jpg`);

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), "np-publish-replay-"));
  db = getDb(join(dir, "test.db"));
  jpeg = await sharp(randomBytes(200 * 200 * 3), { raw: { width: 200, height: 200, channels: 3 } })
    .jpeg({ quality: 92 })
    .toBuffer();
});

afterEach(() => {
  db.close();
  rmSync(dir, { recursive: true, force: true });
});

function save(title: string, id?: number): Post {
  const input = { title, markup: `<head><title>${title}</title></head><body></body>` };
  return id === undefined ? createPost(db, input) : updatePost(db, id, input)!;
}

function render(post: Post): void {
  mkdirSync(dir, { recursive: true });
  writeFileSync(slide(1), jpeg);
  writeFileSync(slide(2), jpeg);
  writeFileSync(join(dir, "slides.json"), JSON.stringify({ title: post.title }));
  recordRender(db, { postId: post.id, outputDir: dir, slideCount: 2, sourceHash: sourceHash(post) });
}

describe("a post is edited after its render, then published", () => {
  let published: { status: string; text: string; slides: string };

  it("the edit is saved and the render is not made again", async () => {
    const post = save("Fares go up in May");
    render(post);
    save("Fares go up in June", post.id);
    await publishPost(db, post.id).catch(() => undefined);

    const { status, title } = findPost(db, post.id)!;
    const { title: slides } = JSON.parse(readFileSync(join(dir, "slides.json"), "utf8")) as { title: string };
    expect(title).toBe("Fares go up in June");
    expect(slides).toBe("Fares go up in May");
    published = { status, text: title, slides };
  });

  it("slides with an older text are not published", () => {
    expect(published.status).toBe("draft");
  });
});

const madeSmallerOnce = () => sharp(jpeg).jpeg({ quality: 85, mozjpeg: true }).toBuffer();

describe("Publish is pressed again while the first one runs", () => {
  let expected: Buffer;
  let firstSlide: Buffer;

  it("both answer that the post is published", async () => {
    const post = save("T");
    render(post);
    expected = await madeSmallerOnce();
    const first = publishPost(db, post.id);
    while (readFileSync(slide(1)).equals(jpeg)) await nextTurn();
    const results = await Promise.all([first, publishPost(db, post.id)]);
    expect(results.map((r) => r.post.status)).toEqual(["published", "published"]);
    firstSlide = readFileSync(slide(1));
  });

  it.fails("the first slide is made smaller once", () => {
    expect(firstSlide.equals(expected)).toBe(true);
  });
});

describe("a publish stops at the second slide, and Publish is pressed again", () => {
  let expected: Buffer;
  let firstSlide: Buffer;

  it("the second try publishes the post", async () => {
    const post = save("T");
    render(post);
    expected = await madeSmallerOnce();
    writeFileSync(slide(2), "not a picture");
    await expect(publishPost(db, post.id)).rejects.toThrow();
    writeFileSync(slide(2), jpeg);
    expect((await publishPost(db, post.id)).post.status).toBe("published");
    firstSlide = readFileSync(slide(1));
  });

  it.fails("the first slide is made smaller once", () => {
    expect(firstSlide.equals(expected)).toBe(true);
  });
});
