import Database from "better-sqlite3";
import { decodeHTML } from "entities";
import { stripHtml } from "../scrape/body.js";
import type { Database as DB } from "better-sqlite3";
import { dbPath, ensureParent, sourcesSeedPath } from "../util/paths.js";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { SourceConfig } from "../types.js";

export type { DB };

function defaultDbPath(): string {
  return dbPath();
}

function defaultSourcesPath(): string {
  return sourcesSeedPath();
}

const CURRENT_SCHEMA_VERSION = 11;

export function getDb(dbPath?: string): DB {
  const p = resolve(dbPath ?? defaultDbPath());
  ensureParent(p);
  const db = new Database(p);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  migrate(db);
  return db;
}

/** @deprecated Use getDb instead */
export function open(path: string): DB {
  return getDb(path);
}

const FEED_ITEMS_SCHEMA = `
  CREATE TABLE IF NOT EXISTS feed_items (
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
    listed       INTEGER NOT NULL DEFAULT 1,
    unlisted_at  TEXT,
    UNIQUE (source_id, guid)
  );

  CREATE INDEX IF NOT EXISTS idx_feed_items_sort ON feed_items(sort_at DESC, id DESC);
  CREATE INDEX IF NOT EXISTS idx_feed_items_source_read ON feed_items(source_id, read_at);
`;

const SCHEMA_CURRENT = `
  CREATE TABLE IF NOT EXISTS posts (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    title        TEXT NOT NULL,
    description  TEXT NOT NULL DEFAULT '',
    markup       TEXT NOT NULL,
    theme        TEXT NOT NULL DEFAULT 'warm-industrial-1',
    status       TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
    created_at   TEXT NOT NULL,
    updated_at   TEXT NOT NULL,
    published_at TEXT,
    client_key   TEXT
  );

  CREATE INDEX IF NOT EXISTS idx_posts_status_updated_at ON posts(status, updated_at);

  CREATE TABLE IF NOT EXISTS keywords (
    id   INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE COLLATE NOCASE
  );

  CREATE TABLE IF NOT EXISTS post_keywords (
    post_id    INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
    keyword_id INTEGER NOT NULL REFERENCES keywords(id) ON DELETE CASCADE,
    PRIMARY KEY (post_id, keyword_id)
  );

  CREATE INDEX IF NOT EXISTS idx_post_keywords_keyword_id ON post_keywords(keyword_id);

  CREATE TABLE IF NOT EXISTS renders (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    post_id     INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
    output_dir  TEXT NOT NULL,
    slide_count INTEGER NOT NULL DEFAULT 0,
    optimized   INTEGER NOT NULL DEFAULT 0,
    created_at  TEXT NOT NULL,
    source_hash TEXT
  );

  CREATE INDEX IF NOT EXISTS idx_renders_post_id ON renders(post_id);

  CREATE TABLE IF NOT EXISTS sources (
    id              TEXT PRIMARY KEY,
    name            TEXT NOT NULL,
    rss_url         TEXT NOT NULL UNIQUE,
    enabled         INTEGER NOT NULL DEFAULT 1,
    created_at      TEXT NOT NULL,
    category        TEXT,
    etag            TEXT,
    last_modified   TEXT,
    last_fetched_at TEXT,
    last_error      TEXT
  );

  CREATE TABLE IF NOT EXISTS articles (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    source_id    TEXT REFERENCES sources(id) ON DELETE SET NULL,
    source_name  TEXT NOT NULL DEFAULT '',
    guid         TEXT NOT NULL,
    title        TEXT NOT NULL,
    url          TEXT,
    body         TEXT NOT NULL DEFAULT '',
    published_at TEXT NOT NULL,
    saved_at     TEXT NOT NULL,
    note         TEXT NOT NULL DEFAULT '',
    UNIQUE (source_id, guid)
  );

  CREATE INDEX IF NOT EXISTS idx_articles_saved_at ON articles(saved_at);
${FEED_ITEMS_SCHEMA}
  CREATE TABLE IF NOT EXISTS uploads (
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

  CREATE TABLE IF NOT EXISTS settings (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
`;

const POSTS_CLIENT_KEY_INDEX = `
  CREATE UNIQUE INDEX IF NOT EXISTS idx_posts_client_key ON posts(client_key);
`;

function seedSourcesFromJson(db: DB): void {
  if (resolve(db.name) !== defaultDbPath()) return;
  const jsonPath = defaultSourcesPath();
  if (!existsSync(jsonPath)) return;

  const raw = readFileSync(jsonPath, "utf8").trim();
  if (!raw) return;

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return;
  }
  if (!Array.isArray(parsed)) return;

  const now = new Date().toISOString();
  const stmt = db.prepare(`
    INSERT OR IGNORE INTO sources (id, name, rss_url, enabled, created_at)
    VALUES (@id, @name, @rss_url, @enabled, @created_at)
  `);
  const tx = db.transaction((rows: SourceConfig[]) => {
    for (const row of rows) {
      if (!row?.id || !row?.rss) continue;
      stmt.run({
        id: row.id,
        name: row.name ?? row.id,
        rss_url: row.rss,
        enabled: row.enabled === false ? 0 : 1,
        created_at: now,
      });
    }
  });
  tx(parsed as SourceConfig[]);
}

function migrateV1ToV2(db: DB): void {
  const postCols = (db.pragma("table_info(posts)") as Array<{ name: string }>).map((c) => c.name);
  if (!postCols.includes("title")) {
    db.exec(`ALTER TABLE posts ADD COLUMN title TEXT NOT NULL DEFAULT ''`);
  }
  if (!postCols.includes("theme")) {
    db.exec(`ALTER TABLE posts ADD COLUMN theme TEXT NOT NULL DEFAULT 'warm-industrial'`);
  }
  if (!postCols.includes("status")) {
    db.exec(`ALTER TABLE posts ADD COLUMN status TEXT NOT NULL DEFAULT 'rendered'`);
  }
  if (!postCols.includes("updated_at")) {
    db.exec(`ALTER TABLE posts ADD COLUMN updated_at TEXT NOT NULL DEFAULT ''`);
    db.exec(`UPDATE posts SET updated_at = created_at WHERE updated_at = ''`);
  }
  db.exec(`UPDATE posts SET status = 'rendered' WHERE status = ''`);

  db.exec(`
    CREATE TABLE IF NOT EXISTS settings (
      key   TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);

  const articleCols = (db.pragma("table_info(articles)") as Array<{ name: string }>).map((c) => c.name);
  if (!articleCols.includes("source_name")) {
    db.exec(`ALTER TABLE articles ADD COLUMN source_name TEXT NOT NULL DEFAULT ''`);
  }
  if (!articleCols.includes("created_at")) {
    db.exec(`ALTER TABLE articles ADD COLUMN created_at TEXT NOT NULL DEFAULT ''`);
    if (articleCols.includes("scraped_at")) {
      db.exec(`UPDATE articles SET created_at = scraped_at WHERE created_at = ''`);
    }
  }
}

function migrateV2ToV3(db: DB): void {
  db.exec(`
    DROP TABLE IF EXISTS posts;
    DROP TABLE IF EXISTS articles;
    DROP INDEX IF EXISTS idx_posts_date;
    DROP INDEX IF EXISTS idx_articles_published_at;
    DROP INDEX IF EXISTS idx_articles_source_id;
  `);
  db.exec(SCHEMA_CURRENT);
}

const LEGACY_THEME = "warm-industrial";
const RENAMED_THEME = "warm-industrial-1";

function migrateV3ToV4(db: DB): void {
  db.prepare(`UPDATE posts SET theme = ? WHERE theme = ?`).run(RENAMED_THEME, LEGACY_THEME);
  db.prepare(`UPDATE settings SET value = ? WHERE key = 'defaultTheme' AND value = ?`).run(RENAMED_THEME, LEGACY_THEME);

  const schema = db.prepare(`SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'posts'`).get() as
    { sql: string } | undefined;
  if (!schema?.sql.includes(`DEFAULT '${LEGACY_THEME}'`)) return;

  db.exec(`
      CREATE TABLE posts_migrating (
        id           INTEGER PRIMARY KEY AUTOINCREMENT,
        title        TEXT NOT NULL,
        description  TEXT NOT NULL DEFAULT '',
        markup       TEXT NOT NULL,
        theme        TEXT NOT NULL DEFAULT '${RENAMED_THEME}',
        status       TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
        created_at   TEXT NOT NULL,
        updated_at   TEXT NOT NULL,
        published_at TEXT
      );

      INSERT INTO posts_migrating
        (id, title, description, markup, theme, status, created_at, updated_at, published_at)
        SELECT id, title, description, markup, theme, status, created_at, updated_at, published_at
        FROM posts;

      DROP TABLE posts;
      ALTER TABLE posts_migrating RENAME TO posts;

      CREATE INDEX IF NOT EXISTS idx_posts_status_updated_at ON posts(status, updated_at);
    `);
}

function migrateV4ToV5(db: DB): void {
  db.exec(`DROP TABLE IF EXISTS users`);
}

const V6_SOURCE_COLUMNS = ["category", "etag", "last_modified", "last_fetched_at", "last_error"];

function columnNames(db: DB, table: string): string[] {
  return (db.pragma(`table_info(${table})`) as Array<{ name: string }>).map((c) => c.name);
}

function migrateV5ToV6(db: DB): void {
  const sourceCols = columnNames(db, "sources");
  if (sourceCols.length > 0) {
    for (const col of V6_SOURCE_COLUMNS) {
      if (!sourceCols.includes(col)) db.exec(`ALTER TABLE sources ADD COLUMN ${col} TEXT`);
    }
  }
  const articleCols = columnNames(db, "articles");
  if (articleCols.length > 0 && !articleCols.includes("note")) {
    db.exec(`ALTER TABLE articles ADD COLUMN note TEXT NOT NULL DEFAULT ''`);
  }
  db.exec(SCHEMA_CURRENT);
}

function migrateV6ToV7(db: DB): void {
  if (!columnNames(db, "renders").includes("source_hash")) {
    db.exec(`ALTER TABLE renders ADD COLUMN source_hash TEXT`);
  }
}

function migrateV7ToV8(db: DB): void {
  if (!columnNames(db, "posts").includes("client_key")) {
    db.exec(`ALTER TABLE posts ADD COLUMN client_key TEXT`);
  }
  db.exec(POSTS_CLIENT_KEY_INDEX);
}

function recomputeFeedItemText(db: DB): void {
  if (columnNames(db, "feed_items").length === 0) return;
  const htmlOf = db.prepare("SELECT content_html FROM feed_items WHERE id = ?").pluck();
  const setText = db.prepare("UPDATE feed_items SET title = ?, content_text = ? WHERE id = ?");
  const items = db.prepare("SELECT id, title FROM feed_items").all() as Array<{ id: number; title: string }>;
  for (const { id, title } of items) {
    setText.run(stripHtml(title) || title, stripHtml(htmlOf.get(id) as string), id);
  }
}

function decodeSavedArticles(db: DB): void {
  if (columnNames(db, "articles").length === 0) return;
  const setArticle = db.prepare("UPDATE articles SET title = @title, body = @body WHERE id = @id");
  const articles = db.prepare("SELECT id, title, body FROM articles").all() as Array<{
    id: number;
    title: string;
    body: string;
  }>;
  for (const { id, title, body } of articles) {
    setArticle.run({ id, title: decodeHTML(title), body: decodeHTML(body) });
  }
}

function migrateV8ToV9(db: DB): void {
  recomputeFeedItemText(db);
  decodeSavedArticles(db);
}

function migrateV9ToV10(db: DB): void {
  const cols = columnNames(db, "feed_items");
  if (cols.length === 0 || cols.includes("listed")) return;
  db.exec(`ALTER TABLE feed_items ADD COLUMN listed INTEGER NOT NULL DEFAULT 1`);
}

function migrateV10ToV11(db: DB): void {
  const cols = columnNames(db, "feed_items");
  if (cols.length === 0) return;
  if (!cols.includes("unlisted_at")) db.exec(`ALTER TABLE feed_items ADD COLUMN unlisted_at TEXT`);
  db.exec(`
    UPDATE feed_items SET unlisted_at = NULL WHERE listed = 1 AND unlisted_at IS NOT NULL;
    UPDATE feed_items SET unlisted_at = fetched_at WHERE listed = 0 AND unlisted_at IS NULL;
  `);
}

/**
 * Run one migration step as a unit: its schema work and the `user_version` bump
 * commit together or not at all.
 *
 * `db.exec` with several statements is not atomic, each statement
 * auto-commits, and the v3 → v4 rebuild is `CREATE … INSERT … DROP posts …
 * RENAME`. A crash between the DROP and the RENAME (an OOM kill or `kill -9`
 * during a container boot) left a file with no `posts` table and
 * `user_version` still 3, so every later boot re-entered the step, failed on
 * the missing table, and the app could not start without hand-written SQL.
 * Inside a transaction a crash rolls back to the intact old schema, and the
 * step simply runs again on the next boot.
 *
 * `foreign_keys` cannot change inside a transaction (SQLite ignores the
 * pragma there), so a step that rebuilds a referenced table asks for it to be
 * switched off around the transaction.
 */
export function runMigrationStep(
  db: DB,
  toVersion: number,
  work: (db: DB) => void,
  options: { foreignKeysOff?: boolean } = {},
): void {
  const restoreForeignKeys = options.foreignKeysOff === true && db.pragma("foreign_keys", { simple: true }) === 1;
  if (restoreForeignKeys) db.pragma("foreign_keys = OFF");
  try {
    db.transaction(() => {
      work(db);
      db.pragma(`user_version = ${toVersion}`);
    })();
  } finally {
    if (restoreForeignKeys) db.pragma("foreign_keys = ON");
  }
}

export function migrate(db: DB): void {
  const version = (db.pragma("user_version", { simple: true }) as number) ?? 0;
  if (version >= CURRENT_SCHEMA_VERSION) return;

  if (version === 0) {
    runMigrationStep(db, CURRENT_SCHEMA_VERSION, (d) => d.exec(SCHEMA_CURRENT + POSTS_CLIENT_KEY_INDEX));
    seedSourcesFromJson(db);
    return;
  }

  if (version <= 1) runMigrationStep(db, 2, migrateV1ToV2);
  if (version <= 2) runMigrationStep(db, 3, migrateV2ToV3);
  if (version <= 3) runMigrationStep(db, 4, migrateV3ToV4, { foreignKeysOff: true });
  if (version <= 4) runMigrationStep(db, 5, migrateV4ToV5);
  if (version <= 5) runMigrationStep(db, 6, migrateV5ToV6);
  if (version <= 6) runMigrationStep(db, 7, migrateV6ToV7);
  if (version <= 7) runMigrationStep(db, 8, migrateV7ToV8);
  if (version <= 8) runMigrationStep(db, 9, migrateV8ToV9);
  if (version <= 9) runMigrationStep(db, 10, migrateV9ToV10);
  if (version <= 10) runMigrationStep(db, 11, migrateV10ToV11);

  if (version <= 2) seedSourcesFromJson(db);
}
