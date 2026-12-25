---
summary: The HTTP API's ground rules (the /api prefix, the session guard and its 401, the /api/auth routes, SSE framing, every route's zod schemas and the 400 they answer) and the writing side's routes — posts, themes, settings, uploads — with how the page reads a long list to its end. Renders, publish and export are in api-renders.md; sources, articles, Search and the Reader in api-reader.md.
updated: 2026-12-25
---

# HTTP API

All endpoints are prefixed with `/api/`. The server runs on port 3001 by default.

SSE endpoints stream `event: <type>\ndata: <json>\n\n` frames. Long-running endpoints emit `progress` events during work and end with `done` or `error` ([sse.md](./sse.md)).

Every route is behind the [session guard](./configuration.md#authentication)
except `/api/health`, the plugin's own `/api/auth/*` sign-in routes and what is
not API at all (the UI bundle, `/assets/fonts/`). Without a live session:
**401 `{ error: "unauthorized", reason? }`**, never a redirect, so the UI decides
where to send the user (to its own `/login`). `reason` is set when a session
existed and a check refused it: `ward_session_ended`, `ward_unavailable`.
`/output/*` and `/uploads/*` are guarded too. Guardedness is decided from the
route the router *matched*, so a percent-encoded spelling of a guarded path is
guarded too
([decision](./decisions-security.md#the-guard-decides-from-the-matched-route-not-the-raw-url)),
and an unmatched `/api/...` URL is a 401, not a 404 that says which paths exist.
A 5xx answers `{ error: "Internal Server Error" }`; the real error is only logged.
The log has each request's path without its query, so a search leaves no words in it (`loggedRequest` in
`api/src/app.ts`).

Who needs a session is `api/src/plugins/auth/guard.ts`'s `isGuardedPath`, which the auth plugin's
`isPublic` asks about the matched route. There is no per-route opt-out.

**Every route validates its input** (since 2026-11-11): its `params`,
`querystring` and `body` are zod schemas in its feature's `schemas.ts`, checked
before the handler runs, and a reply for each status the handler sends is
encoded by its response schema, so a field the schema doesn't name never leaves
the server ([decision](./decisions-api.md)). A request that fails its schema is
**400 `{ error: "<the first issue's message>" }`**; each schema writes its own
messages, the handlers' old ones where they had one (`title is required`,
`id must be a positive integer`). The guard runs first, so a signed-out request
is a 401 whatever its body. A query value given twice is a 400 (`Each query
parameter may be given once`). Bad JSON is Fastify's 400 in the same body. The
three streams, `export.zip` and the two file routes have no response schema,
and the upload's multipart body no body schema ([sse.md](./sse.md)).

## Health

| Method | Path | Response |
|--------|------|----------|
| GET | `/api/health` | `{ ok: true }` |

## Accounts and sign-in

The routes are the shared library's, mounted at `/api/auth` by `api/src/plugins/auth/index.ts`
([decision](./decisions-accounts.md)). As the browser sees them they sit under
the base, e.g. `/newspapper/api/auth/login`. Every `POST` refuses a browser
request from another origin (`403 cross_site`).

| Method | Path | Guard | Body → answer |
|--------|------|-------|---------------|
| POST | `/api/auth/login` | public | `{ username, password }` → `{ user, session, ward }` · 401 `invalid_credentials` · 429 `too_many_attempts` |
| POST | `/api/auth/logout` | public | 204 |
| GET | `/api/auth/session` | public | `{ user, session, ward, reason? }`; `user: null` when signed out |
| POST | `/api/auth/password` | session | `{ currentPassword, newPassword }` → 204 |
| POST | `/api/auth/ward/start` | public | `{ returnTo? }` → `{ url }` at Ward. Absent when Ward is not configured. |
| GET | `/api/auth/ward/callback` | public | a 303 to the app's login page (`?ward_error=<code>`), Settings or `returnTo` |
| POST | `/api/auth/ward/link`, `/reauthenticate`, `/unlink`, `/set-password`, `/logout` | session | see the library's guide |

There is no register route and no `/api/me`: the session probe answers who is
signed in, with `role` and `hasPassword`, and Ward's grant map never reaches the
browser.

## Sources, articles, Search and the Reader

The reading side — `/api/sources`, `/api/articles`, the keyword Search
(`POST /api/scrape`, SSE) and the Reader's `/api/reader/*` routes — is in
[api-reader.md](./api-reader.md).

## Posts

The markup is the source of truth. `title`, `description` and `keywords` are
**derived server-side** from the document's `<head>` on every write, so a post
cannot be saved with index columns that disagree with its own document. A
half-typed `<head>` must not fail the debounced autosave, so a missing title
falls back to `"Untitled post"` rather than 400ing — the editor's linter is what
tells the author their title is missing.

| Method | Path | Query / Body | Response |
|--------|------|---------------|----------|
| GET | `/api/posts` | query `status?` (`draft`\|`published`; anything else is no filter), `keyword?`, `search?`, `limit?`, `offset?` (integers; 400 otherwise) | `PostSummary[]`: every post field except `markup` (two queries for any N). `GET /api/posts/:id` has the markup and the `version`. |
| POST | `/api/posts` | `{ markup, theme?, key?, basedOn? }`: a string markup, a string (or null) theme, a UUID the page made for this post, `null` for a text that began from no post | 201 `PostRow` · 400 missing or non-string markup, a non-string or unknown theme, a `key` that is no UUID · 409 with `basedOn: null` when the key's post is there |
| GET | `/api/posts/:id` | — | `PostRow` · 404 |
| PUT | `/api/posts/:id` | `{ markup, theme?, basedOn? }` | `PostRow` · 400 · 404 · 409 on another version. An omitted theme keeps the post's current one. |
| PUT | `/api/posts/:id/status` | `{ status: 'draft' }`: Unpublish. Publishing goes through `/publish` | `PostRow` · 400 · 404 |
| DELETE | `/api/posts/:id` | — | `{ id, deleted: true }` · 404 — render records and keyword links cascade away, and [a draft takes its slides with it](./api-renders.md#a-deleted-draft-takes-its-slides-with-it) |
| GET | `/api/keywords` | — | `string[]`: the name of every keyword a post has, sorted with `localeCompare`. Posts makes its chips from it |

**A save says which version it began from** (since 2026-12-24, [brief 60](../briefs/done/60-an-old-tab-does-not-replace-a-newer-text.md)).
Every full post carries `version`, the hash of its theme and its text, the one a render remembers, so Publish, Unpublish
and a render don't change it. A save sends it back as `basedOn`. When the post has another version, nothing is stored and
the 409 is `{ error, post }`, with the post as it is. A save without `basedOn` is stored whatever is there, as from a page
of an older release. The comparison runs inside the update's transaction. What the editor does with the 409:
[decisions-ui.md](decisions-ui.md#an-old-window-asks-before-it-replaces-a-newer-text).

**A repeated `key` writes the same post** (since 2026-12-22,
[brief 44](../briefs/done/44-a-post-that-was-written-once-exists-once.md)): without `basedOn`,
the 201 carries the post that is there, holding the repeat's text. The editor sends `basedOn: null`: when the answer to a
first save was lost, the repeat gets the 409 with the post it made, and the editor goes on with a PUT. Import .wzd sends
no key.

An unknown `theme` is rejected at save time, not render time — it would
otherwise reach `loadTheme` and throw two steps later.

**`search` is one phrase**, found anywhere in the title, the description or the markup. Capitals and the marks on
letters don't matter on either side (`stiri` finds `Știri` and `știri` finds `stiri`), and `%`, `_` and `\` are plain
characters. The library's search, the Reader's filter and the keyword Search compare text the same way, with
`foldText` (`core/src/util/fold.ts`, since 2026-12-23,
[brief 56](../briefs/done/56-a-search-finds-letters-with-and-without-marks.md)).

## Long lists

`/api/posts`, `/api/articles` and `/api/uploads` answer with the newest 100 when no `limit` is given, and nothing in the
answer says that there are more. So the page asks for **one row more than it shows**: the extra row is not drawn, it
turns "Load more" on. A press asks for the same list again, 100 longer, never for an `offset`: with one, a row deleted
in between would make the next page skip a row. The hook is `ui/src/lib/useLongList.ts`, for Posts, the library and the
image picker. It drops every answer but the one to the newest question, and a list that asks again after a change keeps
its length.

Posts and articles have no highest `limit`. **`/api/uploads` stops at 500**, so the image picker ends there and says
"The newest 500 are shown".

## Renders, publish and export

The renders list, the render route over SSE, Publish and Export ZIP:
[api-renders.md](./api-renders.md).

## Themes

`/api/preview` and every `/api/templates*` route went with the template system
(see decisions.md "The template system is removed"). Theme listing was never
part of that registry, so it survives on its own:

| Method | Path | Body | Response |
|--------|------|------|----------|
| GET | `/api/themes` | — | `Array<{ name, tokens }>` |

## Settings

| Method | Path | Body | Response |
|--------|------|------|----------|
| GET | `/api/settings` | — | `Settings` |
| PUT | `/api/settings` | `Partial<Settings>`: an object; other keys are dropped | `Settings` · 400 not an object, or a `defaultTheme` that isn't a theme on disk |

## Uploads

| Method | Path | Body | Response |
|--------|------|------|----------|
| POST | `/api/uploads` | `multipart/form-data`, one file part | 201 `Upload & { original }` · 400 · 413 · 415 |
| GET | `/api/uploads?limit&offset` | — | `Upload[]`, newest first; a bad `limit` or `offset` falls back to 100 and 0, and a `limit` over 500 is 500 ([long lists](#long-lists)) |
| GET | `/api/uploads/:id` | — | `Upload` · 400 non-integer id · 404 |
| DELETE | `/api/uploads/:id` | — | `{ id, deleted: true }` · 404 |

The response shape adds a **ref** and three URLs to the DB row:
`{ id, ref, filename, mime, width, height, bytes, createdAt, src, url, originalUrl }`.
`src` is the value an `<Image src="…">` carries; `url` is `/uploads/<ref>`
(normalized bytes) and `originalUrl` is `/uploads/<ref>/original`.
`width`/`height`/`bytes` describe the **normalized** copy — what actually gets
served — and the POST response carries the source dimensions separately under
`original`.

Rejections return `{ error, code }`, where `code` is one of `empty_upload`,
`file_too_large`, `unsupported_format`, `unreadable_image`, `image_too_large`.
Format is decided by decoding the bytes, never by the declared `Content-Type` or
the filename.

## Static assets (not API routes)

| Path | Serves |
|------|--------|
| `/assets/fonts/<name>.ttf` | Inter font files |
| `/output/<dir>/slide-NN.jpg` | Rendered slide images |
| `/uploads/<ref>` | An upload's normalized copy. **Guarded**: the render browser gets its bytes from disk (`core/src/render/uploads-route.ts`), not from here. The browser's `<img>` requests carry the session cookie because its `Path` is the app base. |
| `/uploads/<ref>/original` | The untouched upload. Guarded the same way. |
| `/` (all non-API paths) | `ui/dist/` (production mode only) |

`/uploads/*` is served by the uploads route plugin, not `@fastify/static`: the
`:ref` param is matched against `^[a-z0-9][a-z0-9-]*$`, looked up in the
`uploads` table, and the resolved path re-checked for containment in the store
before a byte is read.
