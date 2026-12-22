import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { getDb, type DB } from "./db.js";
import { createPost, setPostStatus, updatePost } from "./posts.js";
import {
  recordRender,
  latestRender,
  latestRenders,
  listRenders,
  findRender,
  markRenderOptimized,
  removeRender,
  sourceHash,
} from "./renders.js";

let tmpDir: string;
let db: DB;

beforeEach(() => {
  tmpDir = mkdtempSync(join(tmpdir(), "np-renders-test-"));
  db = getDb(join(tmpDir, "test.db"));
});

afterEach(() => {
  db.close();
  rmSync(tmpDir, { recursive: true, force: true });
});

function newPost() {
  return createPost(db, { title: "Post", markup: "<head></head><body></body>" });
}

describe("renders", () => {
  it("recordRender stores a run and latestRender returns the newest", () => {
    const post = newPost();
    recordRender(db, { postId: post.id, outputDir: "/output/2026-06-10-1", slideCount: 3 });
    const second = recordRender(db, {
      postId: post.id,
      outputDir: "/output/2026-06-10-2",
      slideCount: 4,
    });

    expect(latestRender(db, post.id)!.id).toBe(second.id);
    expect(latestRender(db, post.id)!.slideCount).toBe(4);
    expect(listRenders(db, post.id)).toHaveLength(2);
  });

  it("defaults optimized to false and flips it on the publish pass", () => {
    const post = newPost();
    const r = recordRender(db, { postId: post.id, outputDir: "/output/x" });
    expect(r.optimized).toBe(false);
    expect(markRenderOptimized(db, r.id)!.optimized).toBe(true);
    expect(markRenderOptimized(db, 9999)).toBeUndefined();
  });

  it("requires a real post", () => {
    expect(() => recordRender(db, { postId: 9999, outputDir: "/output/x" })).toThrow(/FOREIGN KEY constraint failed/);
  });

  it("removeRender deletes the row and leaves the post alone", () => {
    const post = newPost();
    const r = recordRender(db, { postId: post.id, outputDir: "/output/x" });
    expect(removeRender(db, r.id)!.id).toBe(r.id);
    expect(findRender(db, r.id)).toBeUndefined();
    expect(latestRender(db, post.id)).toBeUndefined();
  });
});

describe("the text a render was made from", () => {
  const markup = "<head><title>T</title></head><body></body>";
  const currentOf = (postId: number) => [
    latestRender(db, postId)!.current,
    latestRenders(db).find((r) => r.postId === postId)!.current,
  ];

  it("is the SHA-256 of the theme's name, a new line and the markup", () => {
    expect(sourceHash({ theme: "warm-industrial-2", markup })).toBe(
      "97822fd17e9204a4cf605374550b5afd7f118c10bf0e18a64b18fc6bc6e0c00e",
    );
  });

  it("is current until the markup or the theme changes, and again when they change back", () => {
    const post = createPost(db, { title: "T", markup });
    recordRender(db, { postId: post.id, outputDir: "/output/x", sourceHash: sourceHash(post) });
    expect(currentOf(post.id)).toEqual([true, true]);

    updatePost(db, post.id, { title: "T", markup: `${markup}\n` });
    expect(currentOf(post.id)).toEqual([false, false]);
    updatePost(db, post.id, { title: "T", markup, theme: "warm-industrial-2" });
    expect(currentOf(post.id)).toEqual([false, false]);
    updatePost(db, post.id, { title: "T", markup });
    expect(currentOf(post.id)).toEqual([true, true]);
  });

  it("stays current when the post is published and unpublished", () => {
    const post = createPost(db, { title: "T", markup });
    recordRender(db, { postId: post.id, outputDir: "/output/x", sourceHash: sourceHash(post) });
    setPostStatus(db, post.id, "published");
    setPostStatus(db, post.id, "draft");
    expect(currentOf(post.id)).toEqual([true, true]);
  });

  it("is unknown for a render without a hash, which counts as older", () => {
    const post = createPost(db, { title: "T", markup });
    recordRender(db, { postId: post.id, outputDir: "/output/x" });
    expect(currentOf(post.id)).toEqual([false, false]);
  });
});
