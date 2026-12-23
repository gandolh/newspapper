import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { listArticles, saveArticle } from "./articles.js";
import { getDb, type DB } from "./db.js";
import { createPost, queryPosts } from "./posts.js";

let tmp: string;
let db: DB;

beforeEach(() => {
  tmp = mkdtempSync(join(tmpdir(), "np-fold-"));
  db = getDb(join(tmp, "test.db"));
});

afterEach(() => {
  db.close();
  rmSync(tmp, { recursive: true, force: true });
});

const TITLE = "Știri din Ţara Bârsei";

describe("a search ignores the marks on letters", () => {
  it.each(["stiri", "ȘTIRI", "tara barsei", "știri"])("finds a post and a library article by %s", (search) => {
    createPost(db, { title: TITLE, description: "", markup: "<body></body>", keywords: [] });
    saveArticle(db, { sourceId: "s", sourceName: "S", title: TITLE, url: "https://example.test/a", body: "text" });
    expect(queryPosts(db, { search }).map((p) => p.title)).toEqual([TITLE]);
    expect(listArticles(db, { search }).map((a) => a.title)).toEqual([TITLE]);
  });
});
