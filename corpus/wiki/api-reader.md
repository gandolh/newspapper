---
summary: The reading side of the HTTP API — sources, saved articles, the keyword Search (SSE) and the Reader's stored items (list, open, read state, counts, save, refresh over SSE) — with bodies, responses and error codes. The rest of the API, and the guard every route sits behind, is in api.md.
updated: 2026-12-23
---

# HTTP API — sources, articles and the Reader

The routes behind the `/reader` page. Everything in [api.md](./api.md)'s
preamble applies: the `/api/` prefix, the Ward session guard (401 / 403 / 503),
the SSE framing, and the zod schemas every route validates with: a body or
query of the wrong shape is a 400 `{ error }` carrying the message the handler
used to send. Storage behind these routes: [data-reader.md](./data-reader.md).

## Sources

Sources live in the DB (schema v3 on). They are managed from the Reader's
**Sources** view; there is no separate `/sources` page.

| Method | Path | Body | Response |
|--------|------|------|----------|
| GET | `/api/sources` | — | `Source[]` |
| POST | `/api/sources` | `{ id, name, rss, enabled?, category? }`: non-empty strings, a boolean, a string or null | 201 `Source[]` (full list) · 400 (also an `id` that isn't lower case letters, digits and dashes) · 409 if the address is in the list ("This feed is already in your list as …") or the id exists |
| PUT | `/api/sources/:id` | `Partial<SourceConfig>`, or no body; other keys are dropped | `Source[]` · 400 · 404 · 409 if another source has the address |
| DELETE | `/api/sources/:id` | — | `Source[]` · 404 |
| POST | `/api/sources/:id/ping` | — | `{ ok, itemCount?, latencyMs?, error? }`, the Sources view's "Ping" |

A `Source` is its config (`id`, `name`, `rss`, `enabled`, `category`) plus the
Reader's last refresh of it: `lastFetchedAt` (a 200 or a 304 reached the feed)
and `lastError` (`null` once a refresh succeeds). A blank or absent `category`
is stored as uncategorized (`null`); a non-string one is a 400. The
conditional-GET validators stay server-side.

Deleting a source deletes its stored items and only clears the FK on its saved
articles (`source_id` → `NULL`); `source_name` is a snapshot taken at save
time, so a saved article stays readable under its source's old name.

## Articles

The `articles` table holds only **saved** articles: the library. Neither a
search result nor a Reader item is written there until the user saves it.

| Method | Path | Query / Body | Response |
|--------|------|---------------|----------|
| GET | `/api/articles` | query `sourceId?`, `search?` (a phrase in the title or the body, [compared as in Posts](./api.md#posts)), `limit?`, `offset?` (integers: 400 otherwise, where `limit=abc` used to be a 500) | `ArticleSummary[]` (an `Article` with `body` replaced by a ≤300-char `excerpt`), most recently saved first; [how the library reaches the last one](./api.md#long-lists) |
| GET | `/api/articles/:id` | — | `Article`, its `note` and whole `body` included · 400 · 404 |
| POST | `/api/articles` | body `NewArticle` (`title` required; `sourceId`, `sourceName`, `guid`, `url`, `body`, `publishedAt`, `note` optional, each a string; `sourceId` and `url` may be null) | 400 · 201 `Article`, idempotent on `(source_id, guid)`: a repeat save returns the existing row, its note unchanged. `sourceName` defaults to `'Manual'` when no `sourceId` is given. |
| PATCH | `/api/articles/:id` | `{ note: string }` | `Article` with the note replaced (`''` clears it) · 400 · 404 |
| DELETE | `/api/articles/:id` | — | `{ ok: true }` · 404 |

`Article.note` is why the writer kept it (schema v6), `''` when none. The
Library view shows and edits it. The Reader's "Edit note" asks for the one
article, and **only a 404 means that it was deleted**: after any other failure
no box opens, since a note typed in an empty one would replace the stored note.

## Search (SSE)

`POST /api/scrape`: a live search, not a store. It fetches the enabled sources
and returns items matching any keyword (substring over title and body, capitals
and marks ignored), ranked by total match count. Nothing is written; saving a result is
a separate `POST /api/articles`. Its matching rule is locked
([decision](./decisions.md#keyword-matching-is-case-insensitive-or-substring-over-title--body)).

| Body | SSE events |
|------|------------|
| `{ keywords: string[], maxPerSource?: number }`, or no body (a JSON 400 if `keywords` isn't a list of strings or `maxPerSource` a positive integer) | `progress: { sourceId, status: 'fetching'\|'done'\|'error', count?, error? }` (a `done` count is matches found) · `done: { articles: ScrapedArticle[], errors: Array<{ sourceId, error }> }` · `error: { message }` (e.g. no keywords given) |

`ScrapedArticle` is `{ sourceId, sourceName, guid, title, url, body,
publishedAt, matchCount }`: no `id` or `savedAt`, since it isn't a row. An
undated feed item is left out of Search's results; the Reader keeps it.

## The Reader

Stored feed items (2026-10-09). An **Item** is a row in `feed_items`; it becomes
an **Article** only when saved. Every id is a positive integer, else 400.

| Method | Path | Query / Body | Response |
|--------|------|---------------|----------|
| GET | `/api/reader/items` | query `scope=unread\|all` (default all), `sourceId?`, `category?`, `q?`, `cursor?`, `limit?` (clamped to 1–200, default 50) | `{ items: FeedItemSummary[], nextCursor: string \| null }`, newest first · 400 on a bad `scope` or `cursor`, a non-integer `limit`, or a repeated parameter |
| GET | `/api/reader/items/:id` | — | `FeedItem` (the full item, HTML included) · 404. No side effect. |
| PATCH | `/api/reader/items/:id` | `{ read: boolean }` | `{ id, read }` · 404. Marking a read item read keeps its first read time. |
| POST | `/api/reader/mark-read` | `{ upToId, sourceId? \| category? }` | `{ marked }` · 400 if both narrowings are given |
| GET | `/api/reader/counts` | — | `{ unread, all, unreadBySource }`, every source present, zero included |
| POST | `/api/reader/items/:id/save` | `{ note? }` | 201 `Article` · 404 |
| POST | `/api/reader/refresh` | `{ sourceId? }` | SSE, below |

**The list.** Keyset pagination on `(sort_at, id)`: `nextCursor` is opaque and
`null` on the last page, and an item stored between two pages cannot shift
one. A summary carries `read`, `saved` and a ≤200-character `excerpt` and
**never the item's HTML**, which only `GET /api/reader/items/:id` returns.
`category` absent means no category filter; `category=` (present, blank) means
the uncategorized sources. `q` is the locked keyword rule: comma-separated
terms, OR'd, each a case-insensitive substring of the title or the text. It is
folded in JS, capitals and marks off (`s` matches `Ș`), and `%` and `_` are plain text. The
order stays chronological; nothing is ranked.

**Mark all read.** `upToId` is the highest id the list had loaded, so an item
that arrived after the list loaded stays unread. `category: null` or `''` means
the uncategorized sources; no narrowing means every source.

**Save.** Writes an `articles` row with `guid` = the item's URL, the key Search
uses too, so the item lists as saved and a repeat save returns the same
article, note unchanged. A later note edit is `PATCH /api/articles/:id` with
the item's `articleId`. The Reader asks for the item again before it offers to save, and a repeat save never replaces a stored
note by itself: the typed text goes under it, in the form, for you to save. When another item is open by the time the
save answers, no form can stay: the Reader stores the two notes together, the typed one under the stored one, and a toast
says so. If that fails, the stored note stays and the toast says the typed one wasn't added.

**Refresh** fetches the enabled sources' feeds, or just `sourceId`'s, and
stores the new items. It streams Search's progress shape, where a `done` count
is the number of new items, then `done: { newCount, errors }`. A source's
failure is in `errors` and on its row's `lastError`, never an SSE `error`;
that event means an unknown `sourceId` or a database failure ("Refresh failed",
the detail only logged). A `sourceId` that isn't a string is a JSON 400 before
the stream opens (until 2026-11-11, an `error` event). One refresh runs at a time. A request joins a run, running or
waiting, only when that run covers its feeds, and streams its remaining events. A feed added or given another address
after a run listed its feeds gets a run of its own, which starts when the ones before it end. The Sources view asks
for one feed's refresh after adding it or changing its address. How
the loop runs: [architecture.md](./architecture.md#the-reader).
