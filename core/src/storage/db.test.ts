import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { mkdtempSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { getDb, migrate } from "./db.js";
import { listFeedItems, purgeFeedItems } from "./feed-items.js";

let tmpDir: string;

beforeEach(() => {
  tmpDir = mkdtempSync(join(tmpdir(), "np-db-test-"));
});

afterEach(() => {
  vi.unstubAllEnvs();
  rmSync(tmpDir, { recursive: true, force: true });
});

function columns(db: ReturnType<typeof getDb>, table: string): string[] {
  return (db.pragma(`table_info(${table})`) as Array<{ name: string }>).map((c) => c.name);
}

function tableNames(db: ReturnType<typeof getDb>): string[] {
  return (db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as Array<{ name: string }>).map(
    (r) => r.name,
  );
}

function indexNames(db: ReturnType<typeof getDb>): string[] {
  return (db.prepare("SELECT name FROM sqlite_master WHERE type='index'").all() as Array<{ name: string }>).map(
    (r) => r.name,
  );
}

const FIRST_SOURCES = ["bbc", "context", "factual", "g4media", "hotnews", "politica-la-minut"];

function useAsDefaultDb(name: string): string {
  const path = join(tmpDir, name);
  vi.stubEnv("NEWSPAPPER_DB_PATH", path);
  return path;
}

function sourceIds(db: ReturnType<typeof getDb>): string[] {
  return (db.prepare("SELECT id FROM sources ORDER BY id").all() as Array<{ id: string }>).map((r) => r.id);
}

describe("getDb — fresh install", () => {
  it("sets user_version to 11", () => {
    const db = getDb(join(tmpDir, "fresh.db"));
    const ver = db.pragma("user_version", { simple: true }) as number;
    db.close();
    expect(ver).toBe(11);
  });

  it("defaults posts.theme to the renamed theme", () => {
    const db = getDb(join(tmpDir, "fresh.db"));
    const now = new Date().toISOString();
    db.prepare(`INSERT INTO posts (title, markup, created_at, updated_at) VALUES (?, ?, ?, ?)`).run(
      "T",
      "<head></head><body></body>",
      now,
      now,
    );
    const row = db.prepare("SELECT theme FROM posts").get() as { theme: string };
    db.close();
    expect(row.theme).toBe("warm-industrial-1");
  });

  it("creates every v3 table", () => {
    const db = getDb(join(tmpDir, "fresh.db"));
    const tables = tableNames(db);
    db.close();
    for (const t of ["posts", "keywords", "post_keywords", "renders", "sources", "articles", "uploads", "settings"]) {
      expect(tables).toContain(t);
    }
  });

  it("creates posts with the authored-document columns and no payload", () => {
    const db = getDb(join(tmpDir, "fresh.db"));
    const cols = columns(db, "posts");
    db.close();
    expect(cols).toEqual([
      "id",
      "title",
      "description",
      "markup",
      "theme",
      "status",
      "created_at",
      "updated_at",
      "published_at",
      "client_key",
    ]);
    expect(cols).not.toContain("payload");
    expect(cols).not.toContain("output_dir");
    expect(cols).not.toContain("date");
  });

  it("creates articles with guid, saved_at and the denormalized source name", () => {
    const db = getDb(join(tmpDir, "fresh.db"));
    const cols = columns(db, "articles");
    db.close();
    expect(cols).toEqual([
      "id",
      "source_id",
      "source_name",
      "guid",
      "title",
      "url",
      "body",
      "published_at",
      "saved_at",
      "note",
    ]);
  });

  it("creates feed_items, the Reader columns on sources, and their indexes (v6)", () => {
    const db = getDb(join(tmpDir, "fresh.db"));
    const items = columns(db, "feed_items");
    const sources = columns(db, "sources");
    const idx = indexNames(db);
    db.close();
    expect(items).toEqual([
      "id",
      "source_id",
      "guid",
      "title",
      "url",
      "author",
      "content_html",
      "content_text",
      "published_at",
      "fetched_at",
      "sort_at",
      "read_at",
      "listed",
      "unlisted_at",
    ]);
    expect(sources).toEqual([
      "id",
      "name",
      "rss_url",
      "enabled",
      "created_at",
      "category",
      "etag",
      "last_modified",
      "last_fetched_at",
      "last_error",
    ]);
    expect(idx).toContain("idx_feed_items_sort");
    expect(idx).toContain("idx_feed_items_source_read");
  });

  it("creates the listing indexes named in the schema", () => {
    const db = getDb(join(tmpDir, "fresh.db"));
    const idx = indexNames(db);
    db.close();
    expect(idx).toContain("idx_posts_status_updated_at");
    expect(idx).toContain("idx_articles_saved_at");
    expect(idx).toContain("idx_post_keywords_keyword_id");
  });

  it("enforces the posts.status CHECK constraint", () => {
    const db = getDb(join(tmpDir, "fresh.db"));
    const now = new Date().toISOString();
    const insert = () =>
      db
        .prepare(
          `INSERT INTO posts (title, markup, theme, status, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?)`,
        )
        .run("T", "<head></head><body></body>", "warm-industrial-1", "rendered", now, now);
    expect(insert).toThrow(/CHECK constraint failed/);
    db.close();
  });

  it("enforces foreign keys", () => {
    const db = getDb(join(tmpDir, "fresh.db"));
    expect(db.pragma("foreign_keys", { simple: true })).toBe(1);
    const orphan = () =>
      db
        .prepare(
          `INSERT INTO renders (post_id, output_dir, slide_count, created_at)
           VALUES (?, ?, ?, ?)`,
        )
        .run(9999, "/tmp/nope", 1, new Date().toISOString());
    expect(orphan).toThrow(/FOREIGN KEY constraint failed/);
    db.close();
  });

  it("gives a new default DB the first sources", () => {
    useAsDefaultDb("default.db");
    const db = getDb();
    const ids = sourceIds(db);
    db.close();
    expect(ids).toEqual(FIRST_SOURCES);
  });

  it("does not seed sources from data/sources.json into a non-default DB", () => {
    const db = getDb(join(tmpDir, "fresh.db"));
    const row = db.prepare("SELECT COUNT(*) AS n FROM sources").get() as { n: number };
    db.close();
    expect(row.n).toBe(0);
  });
});

describe("migrate — idempotence", () => {
  it("re-running migrate on a current DB changes nothing", () => {
    const dbPath = join(tmpDir, "again.db");
    const db = getDb(dbPath);
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO posts (title, markup, theme, status, created_at, updated_at)
       VALUES (?, ?, ?, 'draft', ?, ?)`,
    ).run("Kept", "<head></head><body></body>", "warm-industrial-1", now, now);

    migrate(db);
    migrate(db);

    const ver = db.pragma("user_version", { simple: true }) as number;
    const rows = db.prepare("SELECT title FROM posts").all() as Array<{ title: string }>;
    db.close();
    expect(ver).toBe(11);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.title).toBe("Kept");
  });
});

describe("migrate — a deleted first source", () => {
  it("stays deleted when a version 5 DB takes its next step", () => {
    useAsDefaultDb("default.db");
    const before = getDb();
    before.prepare("DELETE FROM sources WHERE id = 'bbc'").run();
    before.pragma("user_version = 5");
    before.close();

    const db = getDb();
    const ids = sourceIds(db);
    db.close();
    expect(ids).toEqual(["context", "factual", "g4media", "hotnews", "politica-la-minut"]);
  });
});

describe("migrate — v3 → v4 (the warm-industrial rename)", () => {
  function buildV3Db(dbPath: string) {
    const db = new Database(dbPath);
    db.exec(`
      CREATE TABLE posts (
        id           INTEGER PRIMARY KEY AUTOINCREMENT,
        title        TEXT NOT NULL,
        description  TEXT NOT NULL DEFAULT '',
        markup       TEXT NOT NULL,
        theme        TEXT NOT NULL DEFAULT 'warm-industrial',
        status       TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
        created_at   TEXT NOT NULL,
        updated_at   TEXT NOT NULL,
        published_at TEXT
      );
      CREATE INDEX idx_posts_status_updated_at ON posts(status, updated_at);
      CREATE TABLE keywords (
        id   INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL UNIQUE COLLATE NOCASE
      );
      CREATE TABLE post_keywords (
        post_id    INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
        keyword_id INTEGER NOT NULL REFERENCES keywords(id) ON DELETE CASCADE,
        PRIMARY KEY (post_id, keyword_id)
      );
      CREATE TABLE renders (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        post_id     INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
        output_dir  TEXT NOT NULL,
        slide_count INTEGER NOT NULL DEFAULT 0,
        optimized   INTEGER NOT NULL DEFAULT 0,
        created_at  TEXT NOT NULL
      );
      CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    `);
    const now = "2026-08-01T00:00:00.000Z";
    const post = db.prepare(
      `INSERT INTO posts (title, markup, theme, status, created_at, updated_at)
       VALUES (?, ?, ?, 'draft', ?, ?)`,
    );
    post.run("Legacy", "<head></head><body></body>", "warm-industrial", now, now);
    post.run("Already moved", "<head></head><body></body>", "warm-industrial-2", now, now);
    db.prepare(`INSERT INTO keywords (id, name) VALUES (1, 'news')`).run();
    db.prepare(`INSERT INTO post_keywords (post_id, keyword_id) VALUES (1, 1)`).run();
    db.prepare(`INSERT INTO renders (post_id, output_dir, slide_count, created_at) VALUES (1, ?, 3, ?)`).run(
      "/output/2026-08-01-1",
      now,
    );
    db.prepare(`INSERT INTO settings (key, value) VALUES (?, ?)`).run("defaultTheme", "warm-industrial");
    db.pragma("user_version = 3");
    db.close();
  }

  it("an interrupted rebuild rolls back to an intact, re-migratable v3", () => {
    const dbPath = join(tmpDir, "v3.db");
    buildV3Db(dbPath);
    const raw = new Database(dbPath);
    raw.exec("CREATE VIEW post_titles AS SELECT title FROM posts");
    raw.close();

    expect(() => getDb(dbPath)).toThrow(/post_titles/);

    const after = new Database(dbPath);
    const tables = (
      after.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as Array<{
        name: string;
      }>
    ).map((r) => r.name);
    const titles = after.prepare("SELECT title FROM posts ORDER BY id").all();
    const version = after.pragma("user_version", { simple: true });
    expect(tables).toContain("posts");
    expect(tables).not.toContain("posts_migrating");
    expect(titles).toEqual([{ title: "Legacy" }, { title: "Already moved" }]);
    expect(version).toBe(3);
    after.exec("DROP VIEW post_titles");
    after.close();
    const db = getDb(dbPath);
    expect(db.pragma("user_version", { simple: true })).toBe(11);
    expect(db.prepare("SELECT COUNT(*) AS n FROM posts").get()).toEqual({ n: 2 });
    expect(db.prepare("SELECT COUNT(*) AS n FROM renders").get()).toEqual({ n: 1 });
    db.close();
  });

  it("rewrites stored rows and leaves the other family members alone", () => {
    const dbPath = join(tmpDir, "v3.db");
    buildV3Db(dbPath);
    const db = getDb(dbPath);
    const rows = db.prepare("SELECT title, theme FROM posts ORDER BY id").all() as Array<{
      title: string;
      theme: string;
    }>;
    const ver = db.pragma("user_version", { simple: true }) as number;
    db.close();
    expect(ver).toBe(11);
    expect(rows).toEqual([
      { title: "Legacy", theme: "warm-industrial-1" },
      { title: "Already moved", theme: "warm-industrial-2" },
    ]);
  });

  it("rewrites the defaultTheme setting", () => {
    const dbPath = join(tmpDir, "v3.db");
    buildV3Db(dbPath);
    const db = getDb(dbPath);
    const row = db.prepare("SELECT value FROM settings WHERE key = ?").get("defaultTheme") as {
      value: string;
    };
    db.close();
    expect(row.value).toBe("warm-industrial-1");
  });

  it("rewrites the posts.theme column default", () => {
    const dbPath = join(tmpDir, "v3.db");
    buildV3Db(dbPath);
    const db = getDb(dbPath);
    const now = new Date().toISOString();
    db.prepare(`INSERT INTO posts (title, markup, created_at, updated_at) VALUES (?, ?, ?, ?)`).run(
      "Fresh",
      "<head></head><body></body>",
      now,
      now,
    );
    const row = db.prepare(`SELECT theme FROM posts WHERE title = 'Fresh'`).get() as {
      theme: string;
    };
    db.close();
    expect(row.theme).toBe("warm-industrial-1");
  });

  it("keeps the child rows the table rebuild could have cascaded away", () => {
    const dbPath = join(tmpDir, "v3.db");
    buildV3Db(dbPath);
    const db = getDb(dbPath);
    const keywords = db.prepare("SELECT COUNT(*) AS n FROM post_keywords").get() as { n: number };
    const renders = db.prepare("SELECT COUNT(*) AS n FROM renders").get() as { n: number };
    const violations = db.pragma("foreign_key_check") as unknown[];
    const idx = indexNames(db);
    const fk = db.pragma("foreign_keys", { simple: true });
    db.close();
    expect(keywords.n).toBe(1);
    expect(renders.n).toBe(1);
    expect(violations).toEqual([]);
    expect(idx).toContain("idx_posts_status_updated_at");
    expect(fk).toBe(1);
  });

  it("still enforces the status CHECK on the rebuilt table", () => {
    const dbPath = join(tmpDir, "v3.db");
    buildV3Db(dbPath);
    const db = getDb(dbPath);
    const now = new Date().toISOString();
    const insert = () =>
      db
        .prepare(`INSERT INTO posts (title, markup, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?)`)
        .run("Bad", "<head></head><body></body>", "rendered", now, now);
    expect(insert).toThrow(/CHECK constraint failed/);
    db.close();
  });

  it("is a no-op when run again — including on a DB that never held the old value", () => {
    const dbPath = join(tmpDir, "v3.db");
    buildV3Db(dbPath);
    const first = getDb(dbPath);
    const before = first.prepare(`SELECT sql FROM sqlite_master WHERE name = 'posts'`).get();
    migrate(first);
    migrate(first);
    const after = first.prepare(`SELECT sql FROM sqlite_master WHERE name = 'posts'`).get();
    const rows = first.prepare("SELECT COUNT(*) AS n FROM posts").get() as { n: number };
    first.close();
    expect(after).toEqual(before);
    expect(rows.n).toBe(2);

    const fresh = getDb(join(tmpDir, "never-legacy.db"));
    migrate(fresh);
    const ver = fresh.pragma("user_version", { simple: true }) as number;
    fresh.close();
    expect(ver).toBe(11);
  });
});

describe("migrate — v2 schema (payload posts) with existing rows", () => {
  function buildV2Db(dbPath: string) {
    const db = new Database(dbPath);
    db.exec(`
      CREATE TABLE articles (
        id            INTEGER PRIMARY KEY AUTOINCREMENT,
        source_id     TEXT NOT NULL,
        source_name   TEXT NOT NULL DEFAULT '',
        title         TEXT NOT NULL,
        url           TEXT UNIQUE,
        published_at  TEXT NOT NULL,
        body          TEXT NOT NULL DEFAULT '',
        created_at    TEXT NOT NULL
      );
      CREATE INDEX idx_articles_published_at ON articles(published_at);
      CREATE INDEX idx_articles_source_id ON articles(source_id);
      CREATE TABLE posts (
        id           INTEGER PRIMARY KEY AUTOINCREMENT,
        date         TEXT NOT NULL,
        title        TEXT NOT NULL DEFAULT '',
        theme        TEXT NOT NULL DEFAULT 'warm-industrial',
        payload      TEXT NOT NULL,
        status       TEXT NOT NULL DEFAULT 'draft',
        output_dir   TEXT,
        created_at   TEXT NOT NULL,
        updated_at   TEXT NOT NULL
      );
      CREATE INDEX idx_posts_date ON posts(date);
      CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    `);
    db.prepare(
      `INSERT INTO posts (date, title, theme, payload, status, output_dir, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'rendered', ?, ?, ?)`,
    ).run(
      "2026-06-10",
      "Old post",
      "warm-industrial",
      '{"date":"2026-06-10","title":"Old post","theme":"warm-industrial","slides":[]}',
      "/output/2026-06-10-1",
      "2026-06-10T00:00:00.000Z",
      "2026-06-10T00:00:00.000Z",
    );
    db.prepare(
      `INSERT INTO articles (source_id, source_name, title, url, published_at, body, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      "bbc",
      "BBC News",
      "Old article",
      "https://bbc.co.uk/1",
      "2026-06-10T09:00:00.000Z",
      "body",
      "2026-06-10T09:00:00.000Z",
    );
    db.prepare(`INSERT INTO settings (key, value) VALUES (?, ?)`).run("defaultTheme", "warm-industrial");
    db.pragma("user_version = 2");
    db.close();
  }

  it("migrates to the current version without throwing", () => {
    const dbPath = join(tmpDir, "v2.db");
    buildV2Db(dbPath);
    const db = getDb(dbPath);
    const ver = db.pragma("user_version", { simple: true }) as number;
    db.close();
    expect(ver).toBe(11);
  });

  it("drops every payload post — they carry no markup to derive from", () => {
    const dbPath = join(tmpDir, "v2.db");
    buildV2Db(dbPath);
    const db = getDb(dbPath);
    const cols = columns(db, "posts");
    const row = db.prepare("SELECT COUNT(*) AS n FROM posts").get() as { n: number };
    db.close();
    expect(cols).not.toContain("payload");
    expect(row.n).toBe(0);
  });

  it("drops every scraped article — v3 persists only saved ones", () => {
    const dbPath = join(tmpDir, "v2.db");
    buildV2Db(dbPath);
    const db = getDb(dbPath);
    const row = db.prepare("SELECT COUNT(*) AS n FROM articles").get() as { n: number };
    db.close();
    expect(row.n).toBe(0);
  });

  it("keeps settings rows", () => {
    const dbPath = join(tmpDir, "v2.db");
    buildV2Db(dbPath);
    const db = getDb(dbPath);
    const row = db.prepare("SELECT value FROM settings WHERE key = ?").get("defaultTheme") as
      { value: string } | undefined;
    db.close();
    expect(row?.value).toBe("warm-industrial-1");
  });

  it("adds the tables v3 introduced", () => {
    const dbPath = join(tmpDir, "v2.db");
    buildV2Db(dbPath);
    const db = getDb(dbPath);
    const tables = tableNames(db);
    db.close();
    for (const t of ["keywords", "post_keywords", "renders", "sources", "uploads"]) {
      expect(tables).toContain(t);
    }
  });

  it("gives a default DB from before the sources table the first sources", () => {
    const dbPath = useAsDefaultDb("v2.db");
    buildV2Db(dbPath);
    const db = getDb();
    const ids = sourceIds(db);
    db.close();
    expect(ids).toEqual(FIRST_SOURCES);
  });

  it("is safe to open twice", () => {
    const dbPath = join(tmpDir, "v2.db");
    buildV2Db(dbPath);
    getDb(dbPath).close();
    const db = getDb(dbPath);
    const ver = db.pragma("user_version", { simple: true }) as number;
    const tables = tableNames(db);
    db.close();
    expect(ver).toBe(11);
    expect(tables).toContain("post_keywords");
  });
});

describe("migrate — v1 schema (old CLI era)", () => {
  function buildV1Db(dbPath: string) {
    const db = new Database(dbPath);
    db.exec(`
      CREATE TABLE articles (
        id            INTEGER PRIMARY KEY AUTOINCREMENT,
        source_id     TEXT NOT NULL,
        url           TEXT NOT NULL UNIQUE,
        title         TEXT NOT NULL,
        summary       TEXT NOT NULL DEFAULT '',
        body          TEXT NOT NULL DEFAULT '',
        published_at  TEXT NOT NULL,
        scraped_at    TEXT NOT NULL
      );
      CREATE TABLE posts (
        id           INTEGER PRIMARY KEY AUTOINCREMENT,
        date         TEXT NOT NULL,
        run_number   INTEGER NOT NULL,
        payload      TEXT NOT NULL,
        output_dir   TEXT NOT NULL,
        created_at   TEXT NOT NULL,
        UNIQUE(date, run_number)
      );
    `);
    db.prepare(`INSERT INTO posts (date, run_number, payload, output_dir, created_at) VALUES (?, ?, ?, ?, ?)`).run(
      "2024-01-01",
      1,
      '{"date":"2024-01-01","title":"t","theme":"w","slides":[]}',
      "/output/2024-01-01-1",
      "2024-01-01T00:00:00.000Z",
    );
    db.pragma("user_version = 1");
    db.close();
  }

  it("walks all the way forward to the current version in one boot", () => {
    const dbPath = join(tmpDir, "v1.db");
    buildV1Db(dbPath);
    const db = getDb(dbPath);
    const ver = db.pragma("user_version", { simple: true }) as number;
    const cols = columns(db, "posts");
    const rows = db.prepare("SELECT COUNT(*) AS n FROM posts").get() as { n: number };
    db.close();
    expect(ver).toBe(11);
    expect(cols).toContain("markup");
    expect(rows.n).toBe(0);
  });
});

describe("migrate — v5 → v6 (the Reader)", () => {
  function buildV5Db(dbPath: string) {
    const db = new Database(dbPath);
    db.exec(`
      CREATE TABLE posts (
        id           INTEGER PRIMARY KEY AUTOINCREMENT,
        title        TEXT NOT NULL,
        description  TEXT NOT NULL DEFAULT '',
        markup       TEXT NOT NULL,
        theme        TEXT NOT NULL DEFAULT 'warm-industrial-1',
        status       TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
        created_at   TEXT NOT NULL,
        updated_at   TEXT NOT NULL,
        published_at TEXT
      );
      CREATE INDEX idx_posts_status_updated_at ON posts(status, updated_at);
      CREATE TABLE keywords (
        id   INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL UNIQUE COLLATE NOCASE
      );
      CREATE TABLE post_keywords (
        post_id    INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
        keyword_id INTEGER NOT NULL REFERENCES keywords(id) ON DELETE CASCADE,
        PRIMARY KEY (post_id, keyword_id)
      );
      CREATE INDEX idx_post_keywords_keyword_id ON post_keywords(keyword_id);
      CREATE TABLE renders (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        post_id     INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
        output_dir  TEXT NOT NULL,
        slide_count INTEGER NOT NULL DEFAULT 0,
        optimized   INTEGER NOT NULL DEFAULT 0,
        created_at  TEXT NOT NULL
      );
      CREATE INDEX idx_renders_post_id ON renders(post_id);
      CREATE TABLE sources (
        id         TEXT PRIMARY KEY,
        name       TEXT NOT NULL,
        rss_url    TEXT NOT NULL UNIQUE,
        enabled    INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL
      );
      CREATE TABLE articles (
        id           INTEGER PRIMARY KEY AUTOINCREMENT,
        source_id    TEXT REFERENCES sources(id) ON DELETE SET NULL,
        source_name  TEXT NOT NULL DEFAULT '',
        guid         TEXT NOT NULL,
        title        TEXT NOT NULL,
        url          TEXT,
        body         TEXT NOT NULL DEFAULT '',
        published_at TEXT NOT NULL,
        saved_at     TEXT NOT NULL,
        UNIQUE (source_id, guid)
      );
      CREATE INDEX idx_articles_saved_at ON articles(saved_at);
      CREATE TABLE uploads (
        id              INTEGER PRIMARY KEY AUTOINCREMENT,
        filename        TEXT NOT NULL,
        stored_path     TEXT NOT NULL,
        normalized_path TEXT,
        mime            TEXT NOT NULL,
        width           INTEGER,
        height          INTEGER,
        bytes           INTEGER NOT NULL DEFAULT 0,
        created_at      TEXT NOT NULL
      );
      CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    `);
    const now = "2026-10-01T00:00:00.000Z";
    db.prepare(`INSERT INTO sources (id, name, rss_url, enabled, created_at) VALUES (?, ?, ?, ?, ?)`).run(
      "bbc",
      "BBC News",
      "https://bbc.co.uk/rss",
      1,
      now,
    );
    db.prepare(`INSERT INTO sources (id, name, rss_url, enabled, created_at) VALUES (?, ?, ?, ?, ?)`).run(
      "hn",
      "Hacker News",
      "https://news.ycombinator.com/rss",
      0,
      now,
    );
    db.prepare(
      `INSERT INTO articles (source_id, source_name, guid, title, url, body, published_at, saved_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run("bbc", "BBC News", "https://bbc.co.uk/1", "Budget day", "https://bbc.co.uk/1", "about tax", now, now);
    db.prepare(`INSERT INTO posts (title, markup, created_at, updated_at) VALUES (?, ?, ?, ?)`).run(
      "Kept post",
      "<head></head><body></body>",
      now,
      now,
    );
    db.pragma("user_version = 5");
    db.close();
  }

  it("migrates to the current version with sources, articles and posts intact", () => {
    const dbPath = join(tmpDir, "v5.db");
    buildV5Db(dbPath);
    const db = getDb(dbPath);
    const ver = db.pragma("user_version", { simple: true });
    const sources = db.prepare("SELECT * FROM sources ORDER BY id").all();
    const articles = db.prepare("SELECT * FROM articles").all();
    const posts = db.prepare("SELECT title FROM posts").all();
    const items = db.prepare("SELECT COUNT(*) AS n FROM feed_items").get();
    const violations = db.pragma("foreign_key_check");
    db.close();

    expect(ver).toBe(11);
    expect(sources).toEqual([
      {
        id: "bbc",
        name: "BBC News",
        rss_url: "https://bbc.co.uk/rss",
        enabled: 1,
        created_at: "2026-10-01T00:00:00.000Z",
        category: null,
        etag: null,
        last_modified: null,
        last_fetched_at: null,
        last_error: null,
      },
      {
        id: "hn",
        name: "Hacker News",
        rss_url: "https://news.ycombinator.com/rss",
        enabled: 0,
        created_at: "2026-10-01T00:00:00.000Z",
        category: null,
        etag: null,
        last_modified: null,
        last_fetched_at: null,
        last_error: null,
      },
    ]);
    expect(articles).toEqual([
      {
        id: 1,
        source_id: "bbc",
        source_name: "BBC News",
        guid: "https://bbc.co.uk/1",
        title: "Budget day",
        url: "https://bbc.co.uk/1",
        body: "about tax",
        published_at: "2026-10-01T00:00:00.000Z",
        saved_at: "2026-10-01T00:00:00.000Z",
        note: "",
      },
    ]);
    expect(posts).toEqual([{ title: "Kept post" }]);
    expect(items).toEqual({ n: 0 });
    expect(violations).toEqual([]);
  });

  it("leaves the migrated tables shaped exactly like a fresh DB", () => {
    const dbPath = join(tmpDir, "v5.db");
    buildV5Db(dbPath);
    const migrated = getDb(dbPath);
    const fresh = getDb(join(tmpDir, "fresh.db"));
    for (const table of ["sources", "articles", "feed_items"]) {
      expect(migrated.pragma(`table_info(${table})`)).toEqual(fresh.pragma(`table_info(${table})`));
    }
    expect(indexNames(migrated).sort()).toEqual(indexNames(fresh).sort());
    migrated.close();
    fresh.close();
  });

  it("a failing step rolls back to an intact, re-migratable v5", () => {
    const dbPath = join(tmpDir, "v5.db");
    buildV5Db(dbPath);
    const raw = new Database(dbPath);
    raw.exec("CREATE TABLE feed_items (id INTEGER PRIMARY KEY, source_id TEXT)");
    raw.close();

    expect(() => getDb(dbPath)).toThrow(/sort_at/);

    const after = new Database(dbPath);
    expect(after.pragma("user_version", { simple: true })).toBe(5);
    const sourceCols = (after.pragma("table_info(sources)") as Array<{ name: string }>).map((c) => c.name);
    const articleCols = (after.pragma("table_info(articles)") as Array<{ name: string }>).map((c) => c.name);
    expect(sourceCols).not.toContain("category");
    expect(articleCols).not.toContain("note");
    expect(after.prepare("SELECT COUNT(*) AS n FROM articles").get()).toEqual({ n: 1 });

    after.exec("DROP TABLE feed_items");
    after.close();
    const db = getDb(dbPath);
    expect(db.pragma("user_version", { simple: true })).toBe(11);
    expect(columns(db, "sources")).toContain("category");
    expect(db.prepare("SELECT note FROM articles").get()).toEqual({ note: "" });
    db.close();
  });
});

describe("migrate — v6 (posts and renders already there)", () => {
  function buildV6Db(dbPath: string) {
    const db = new Database(dbPath);
    db.exec(`
      CREATE TABLE posts (
        id           INTEGER PRIMARY KEY AUTOINCREMENT,
        title        TEXT NOT NULL,
        description  TEXT NOT NULL DEFAULT '',
        markup       TEXT NOT NULL,
        theme        TEXT NOT NULL DEFAULT 'warm-industrial-1',
        status       TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
        created_at   TEXT NOT NULL,
        updated_at   TEXT NOT NULL,
        published_at TEXT
      );
      CREATE INDEX idx_posts_status_updated_at ON posts(status, updated_at);
      CREATE TABLE renders (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        post_id     INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
        output_dir  TEXT NOT NULL,
        slide_count INTEGER NOT NULL DEFAULT 0,
        optimized   INTEGER NOT NULL DEFAULT 0,
        created_at  TEXT NOT NULL
      );
      CREATE INDEX idx_renders_post_id ON renders(post_id);
      INSERT INTO posts VALUES
        (3, 'Fares', 'About fares', '<body>1</body>', 'warm-industrial-2', 'published', '2026-12-01', '2026-12-02', '2026-12-02'),
        (7, 'Budget', '', '<body>2</body>', 'warm-industrial-1', 'draft', '2026-12-03', '2026-12-04', NULL);
      INSERT INTO renders VALUES (4, 3, '/output/2026-12-02-1', 5, 1, '2026-12-02');
    `);
    db.pragma("user_version = 6");
    db.close();
  }

  it("keeps every post and render as it was", () => {
    const dbPath = join(tmpDir, "v6.db");
    buildV6Db(dbPath);
    const db = getDb(dbPath);
    const posts = db.prepare("SELECT * FROM posts ORDER BY id").all();
    const keys = db.prepare("SELECT client_key FROM posts").pluck().all();
    const renders = db.prepare("SELECT * FROM renders").all();
    db.close();

    expect(posts).toMatchObject([
      {
        id: 3,
        title: "Fares",
        description: "About fares",
        markup: "<body>1</body>",
        theme: "warm-industrial-2",
        status: "published",
        created_at: "2026-12-01",
        updated_at: "2026-12-02",
        published_at: "2026-12-02",
      },
      { id: 7, title: "Budget", markup: "<body>2</body>", status: "draft", published_at: null },
    ]);
    expect(keys).toEqual([null, null]);
    expect(renders).toEqual([
      {
        id: 4,
        post_id: 3,
        output_dir: "/output/2026-12-02-1",
        slide_count: 5,
        optimized: 1,
        created_at: "2026-12-02",
        source_hash: null,
      },
    ]);
  });

  it("shapes posts and renders exactly like a fresh DB", () => {
    const dbPath = join(tmpDir, "v6.db");
    buildV6Db(dbPath);
    const migrated = getDb(dbPath);
    const fresh = getDb(join(tmpDir, "fresh.db"));
    const shape = (db: ReturnType<typeof getDb>, table: string) => [
      db.pragma(`table_info(${table})`),
      db.prepare("SELECT name, sql FROM sqlite_master WHERE type = 'index' AND tbl_name = ? ORDER BY name").all(table),
    ];
    for (const table of ["posts", "renders"]) expect(shape(migrated, table)).toEqual(shape(fresh, table));
    migrated.close();
    fresh.close();
  });
});

describe("the v8 to v9 step", () => {
  it("computes the stored text of feed items and saved articles again, so a filter finds the letters", () => {
    const dbPath = join(tmpDir, "v8.db");
    const before = getDb(dbPath);
    before.exec(`
      INSERT INTO sources (id, name, rss_url, created_at) VALUES ('s', 'S', 'https://s.example/rss', '2026-12-01');
      INSERT INTO feed_items (source_id, guid, title, url, content_html, content_text, fetched_at, sort_at)
        VALUES ('s', 'g', 'Prim&#x103;ria &#8211; azi', 'https://s.example/1', '<p>&icirc;n ora&#x219;</p>', '&icirc;n ora&#x219;',
                '2026-12-01T00:00:00.000Z', '2026-12-01T00:00:00.000Z');
      INSERT INTO articles (source_id, guid, title, body, published_at, saved_at)
        VALUES ('s', 'g', 'Guvern &#8211;', 'ora&#x219; &amp;lt;', '2026-12-01', '2026-12-01');
    `);
    before.pragma("user_version = 8");
    before.close();

    const db = getDb(dbPath);
    expect(listFeedItems(db, { q: "în" }).items).toHaveLength(1);
    expect(db.prepare("SELECT title, content_text FROM feed_items").get()).toEqual({
      title: "Primăria – azi",
      content_text: "în oraș",
    });
    expect(db.prepare("SELECT title, body FROM articles").get()).toEqual({ title: "Guvern –", body: "oraș &lt;" });
    db.close();
  });
});

describe("the v9 to v10 step", () => {
  function buildV9Db(dbPath: string) {
    const db = getDb(dbPath);
    db.exec(`
      DROP TABLE feed_items;
      CREATE TABLE feed_items (
        id           INTEGER PRIMARY KEY AUTOINCREMENT,
        source_id    TEXT NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
        guid         TEXT NOT NULL,
        title        TEXT NOT NULL DEFAULT '',
        url          TEXT NOT NULL,
        author       TEXT,
        content_html TEXT NOT NULL DEFAULT '',
        content_text TEXT NOT NULL DEFAULT '',
        published_at TEXT,
        fetched_at   TEXT NOT NULL,
        sort_at      TEXT NOT NULL,
        read_at      TEXT,
        UNIQUE (source_id, guid)
      );
      CREATE INDEX idx_feed_items_sort ON feed_items(sort_at DESC, id DESC);
      CREATE INDEX idx_feed_items_source_read ON feed_items(source_id, read_at);
      INSERT INTO sources (id, name, rss_url, created_at) VALUES ('s', 'S', 'https://s.example/rss', '2026-12-01');
      INSERT INTO feed_items VALUES
        (4, 's', 'https://s.example/1', 'Read', 'https://s.example/1', 'Ana', '<p>One</p>', 'One',
         '2026-11-01T00:00:00.000Z', '2026-11-02T00:00:00.000Z', '2026-11-01T00:00:00.000Z', '2026-11-03T00:00:00.000Z'),
        (9, 's', 'https://s.example/2', 'Unread and saved', 'https://s.example/2', NULL, '', '',
         NULL, '2026-12-02T00:00:00.000Z', '2026-12-02T00:00:00.000Z', NULL);
      INSERT INTO articles (source_id, guid, title, published_at, saved_at)
        VALUES ('s', 'https://s.example/2', 'Unread and saved', '2026-12-02', '2026-12-02');
    `);
    db.pragma("user_version = 9");
    const items = db.prepare("SELECT * FROM feed_items ORDER BY id").all() as object[];
    db.close();
    return items;
  }

  it("keeps every item with its read and saved state, and takes each one as listed", () => {
    const dbPath = join(tmpDir, "v9.db");
    const before = buildV9Db(dbPath);
    const db = getDb(dbPath);
    expect(db.prepare("SELECT * FROM feed_items ORDER BY id").all()).toEqual(
      before.map((item) => ({ ...item, listed: 1, unlisted_at: null })),
    );
    expect(listFeedItems(db).items).toMatchObject([
      { id: 9, title: "Unread and saved", read: false, saved: true },
      { id: 4, title: "Read", read: true, saved: false },
    ]);
    expect(db.pragma("user_version", { simple: true })).toBe(11);
    db.close();
  });

  it("shapes feed_items exactly like a fresh DB", () => {
    const dbPath = join(tmpDir, "v9.db");
    buildV9Db(dbPath);
    const migrated = getDb(dbPath);
    const fresh = getDb(join(tmpDir, "fresh.db"));
    expect(migrated.pragma("table_info(feed_items)")).toEqual(fresh.pragma("table_info(feed_items)"));
    expect(indexNames(migrated).sort()).toEqual(indexNames(fresh).sort());
    migrated.close();
    fresh.close();
  });
});

describe("the v10 to v11 step", () => {
  const ITEMS = `
    INSERT INTO sources (id, name, rss_url, created_at) VALUES ('s', 'S', 'https://s.example/rss', '2026-09-01');
    INSERT INTO feed_items (id, source_id, guid, title, url, fetched_at, sort_at, read_at, listed) VALUES
      (3, 's', 'https://s.example/3', 'Old, listed', 'https://s.example/3',
       '2026-10-01T00:00:00.000Z', '2026-09-30T00:00:00.000Z', '2026-10-02T00:00:00.000Z', 1),
      (5, 's', 'https://s.example/5', 'Old, dropped', 'https://s.example/5',
       '2026-10-05T00:00:00.000Z', '2026-10-04T00:00:00.000Z', '2026-10-06T00:00:00.000Z', 0),
      (8, 's', 'https://s.example/8', 'New, dropped', 'https://s.example/8',
       '2026-12-20T00:00:00.000Z', '2026-12-19T00:00:00.000Z', NULL, 0);
  `;
  const allItems = (db: ReturnType<typeof getDb>) =>
    db.prepare("SELECT * FROM feed_items ORDER BY id").all() as Array<Record<string, unknown>>;
  const days = (db: ReturnType<typeof getDb>) =>
    db.prepare("SELECT id, unlisted_at FROM feed_items ORDER BY id").raw().all();

  function buildV10Db(...changes: string[]): string {
    const dbPath = join(tmpDir, "v10.db");
    const db = getDb(dbPath);
    for (const sql of changes) db.exec(sql);
    db.pragma("user_version = 10");
    db.close();
    return dbPath;
  }

  it("counts a dropped item's days from the day it was stored, and changes nothing else", () => {
    const dbPath = buildV10Db("ALTER TABLE feed_items DROP COLUMN unlisted_at", ITEMS);
    const raw = new Database(dbPath);
    const before = allItems(raw);
    raw.close();
    expect(before).toHaveLength(3);
    expect(before[0]).not.toHaveProperty("unlisted_at");

    const db = getDb(dbPath);
    expect(db.pragma("user_version", { simple: true })).toBe(11);
    const after = allItems(db);
    expect(after.map(({ unlisted_at: _, ...rest }) => rest)).toEqual(before);
    expect(days(db)).toEqual([
      [3, null],
      [5, "2026-10-05T00:00:00.000Z"],
      [8, "2026-12-20T00:00:00.000Z"],
    ]);
    db.close();

    const again = getDb(dbPath);
    expect(allItems(again)).toEqual(after);
    again.close();
  });

  it("lets the first purge delete what was due before it, and no more", () => {
    const db = getDb(buildV10Db("ALTER TABLE feed_items DROP COLUMN unlisted_at", ITEMS));
    const now = new Date("2026-12-24T00:00:00.000Z");
    expect(purgeFeedItems(db, { retentionDays: 30, now })).toBe(0);
    expect(purgeFeedItems(db, { retentionDays: 30, keepPerSource: 0, now })).toBe(1);
    expect(listFeedItems(db).items.map((item) => item.title)).toEqual(["New, dropped", "Old, listed"]);
    db.close();
  });

  it("passes on a database without feed_items", () => {
    const db = getDb(buildV10Db("DROP TABLE feed_items"));
    expect(db.pragma("user_version", { simple: true })).toBe(11);
    expect(tableNames(db)).not.toContain("feed_items");
    db.close();
  });

  it("fills in what is missing where the column is there already", () => {
    const db = getDb(
      buildV10Db(
        ITEMS,
        "UPDATE feed_items SET unlisted_at = '2026-10-03T00:00:00.000Z' WHERE id = 3",
        "UPDATE feed_items SET unlisted_at = '2026-12-01T00:00:00.000Z' WHERE id = 5",
      ),
    );
    expect(db.pragma("user_version", { simple: true })).toBe(11);
    expect(days(db)).toEqual([
      [3, null],
      [5, "2026-12-01T00:00:00.000Z"],
      [8, "2026-12-20T00:00:00.000Z"],
    ]);
    db.close();
  });

  it("shapes feed_items exactly like a fresh DB", () => {
    const migrated = getDb(buildV10Db("ALTER TABLE feed_items DROP COLUMN unlisted_at"));
    const fresh = getDb(join(tmpDir, "fresh.db"));
    expect(migrated.pragma("table_info(feed_items)")).toEqual(fresh.pragma("table_info(feed_items)"));
    migrated.close();
    fresh.close();
  });
});

describe("posts.client_key", () => {
  it("names one post at most, and any number of posts have none", () => {
    const db = getDb(join(tmpDir, "keys.db"));
    const insert = db.prepare(
      `INSERT INTO posts (title, markup, created_at, updated_at, client_key) VALUES ('T', '', '', '', ?)`,
    );
    insert.run(null);
    insert.run(null);
    insert.run("a");
    expect(() => insert.run("a")).toThrow(/UNIQUE constraint failed: posts.client_key/);
    db.close();
  });
});

describe("default db path", () => {
  const original = process.env["NEWSPAPPER_DB_PATH"];

  afterEach(() => {
    if (original === undefined) delete process.env["NEWSPAPPER_DB_PATH"];
    else process.env["NEWSPAPPER_DB_PATH"] = original;
  });

  it("opens NEWSPAPPER_DB_PATH rather than the repo database", () => {
    const dir = mkdtempSync(join(tmpdir(), "newspapper-dbpath-"));
    const target = join(dir, "override.db");
    process.env["NEWSPAPPER_DB_PATH"] = target;

    const db = getDb();
    db.close();

    expect(existsSync(target)).toBe(true);
    rmSync(dir, { recursive: true, force: true });
  });
});
