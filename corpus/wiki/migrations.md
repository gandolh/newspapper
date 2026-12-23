---
summary: The schema's version history (v1 CLI era through the current version) and how migrate() walks it, one transaction per step so a crash rolls back instead of bricking the database.
updated: 2026-12-24
---

# Migrations

Split out of [data.md](data.md) on 2026-10-02, when the per-step transaction
note pushed that page past the cap.

## History

| Version | Shape |
|---|---|
| 1 | CLI era: `posts(date, run_number, payload, output_dir)`, `articles(scraped_at)` |
| 2 | Web app: `posts.payload` + `status draft\|rendered` + `output_dir`, `settings` |
| 3 | Authored posts: `posts.markup`, `keywords`, `post_keywords`, `renders`, `users`, `uploads`, `sources` in the DB |
| 4 | The theme family: `warm-industrial` → `warm-industrial-1` in `posts.theme`, the column default, and the `defaultTheme` setting |
| 5 | Identity moves to Ward: the `users` table is dropped. Nothing referenced it, so nothing else changes. |
| 6 | The Reader (2026-10-09): `feed_items`; `sources` gains `category`, `etag`, `last_modified`, `last_fetched_at`, `last_error`; `articles` gains `note`. Every row survives. |
| 7 | A render remembers its text (2026-12-22): `renders` gains `source_hash`, NULL for the renders already there, so a post rendered before this step needs one more render before it can be published. |
| 8 | A post is named before it is sent (2026-12-22): `posts` gains `client_key`, NULL for the posts already there, with a unique index. |
| 9 | Stored text shows letters, not codes (2026-12-23): `feed_items.content_text` is computed again from `content_html`; `articles`, which keep no HTML, have the codes in `title` and `body` decoded once. No table changes. |
| 10 | An item knows whether its feed still lists it (2026-12-23): `feed_items` gains `listed`, 1 for the items already there. |
| 11 | An item knows since when its feed doesn't list it (2026-12-24): `feed_items` gains `unlisted_at`, `fetched_at` for the items that are not listed and NULL for the others. So the first purge after the step deletes what the old rule would have deleted. |

The library's `auth_*` tables are not versioned here: it keeps its own
`auth_migrations` table and applies it on boot (2026-10-13), leaving
`user_version` alone.

A fresh database is created at version 11 directly; an existing one walks every
step in one boot. `migrate()` (`core/src/storage/db.ts`) keys on
`PRAGMA user_version` and uses `IF NOT EXISTS` throughout, so re-running is a
no-op. **Each step is one transaction** together with its `user_version` bump
(`runMigrationStep`, since 2026-10-02): a crash mid-step rolls back to the previous
version's intact schema, and the step runs again on the next boot. The v3 → v4
table rebuild turns foreign keys off *around* its transaction, because SQLite
ignores that pragma inside one.

**v2 → v3 destroys rows on purpose.** A v2 post held a composed slide payload
with no markup to derive it from, and v2 articles were transient scrape output.
Both tables are dropped and recreated, so **every v2 post row and every v2
article row is deleted**. `settings` survives untouched. A v1 database walks
v1 → v2 → v3 in one boot and loses its posts the same way.

The first sources in `data/sources.json` are inserted only into a new database
or one older than version 3, so a later step never brings back a deleted one.

**v5 → v6 guards each `ADD COLUMN`.** A v1 or v2 database reaches it through
v2 → v3, which builds its tables from the current schema and so already has
the new columns; adding one twice would throw and roll the step back on every
boot. The new columns also come last in the current schema, so a migrated
table and a fresh one have the same column order. The step's test builds a v5
database from the schema as it shipped, with a source and a saved article. The
one real database on hand (2026-10-09, a local v4 with six sources, two posts
and no saved articles) walked v4 → v6 on a copy with every row intact.

**The code before version 10 runs on a version 10 database.** It opens a file from a later version as it is and names
its columns when it stores an item, so `listed` gets its 1. Tried on 2026-12-23 on a copy with 603 items. Its purge
deletes listed items again, as it used to, and the current code takes the file back with no step.

**The code before version 11 runs on a version 11 database**, and its purge has the old fault there. Tried on 2026-12-24
on a throwaway file with 638 items, with both servers in turn: the same list and counts. It reads `listed` and
`fetched_at` and doesn't know `unlisted_at`, so it deletes a dropped item that is older than 30 days at once, also one
that the newer code was still keeping: 10 of 60 after an answer with half the feed, back unread a day later. It leaves
`unlisted_at` as it was. Back on the current code no step runs, and a dropped item with no day, or a listed one that has
a day, isn't deleted. The next refresh that gets the feed's entries puts both right, and the days of an item that the old
code dropped count from that refresh.

**An index on a new column stays out of `SCHEMA_CURRENT`.** v5 → v6 runs that whole text, on a `posts` table that
doesn't have `client_key` yet, so its index is made by v7 → v8 and, for a new database, right after the schema.
