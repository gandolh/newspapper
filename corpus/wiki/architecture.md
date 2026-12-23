---
summary: How the three npm workspaces and the local generate CLI fit together, the SPA's routing and its load-bearing single-App rule, how a post flows write → compile → render → publish/ZIP, and how the Reader's background refresh runs (one run at a time, one API process). The api/src layout is modules-api.md and the SSE protocol sse.md.
updated: 2026-12-23
---

# Architecture

## Overview

A **monorepo web app** with three npm workspaces, plus a local CLI that never ships:

```
newspapper/          ← repo root (concurrently, vitest, tsc, eslint, prettier)
  core/              ← @newspapper/core: the library (Node-only, except the compiler)
  api/               ← @newspapper/api: Fastify HTTP server (port 3001)
  ui/                ← @newspapper/ui: Vite + React SPA (port 4321)
  cli/               ← @newspapper/cli: npm run generate, a .wzd draft from Claude (local only)
  assets/            ← design-systems/ (slide themes), fonts/ (Inter, for the renderer)
  data/              ← newspapper.db (gitignored); sources.json is a one-time seed
  output/            ← rendered slide images per run (gitignored)
  uploads/           ← originals/ + normalized/ image store (gitignored, UPLOADS_DIR)
```

Dependency direction is one way: `ui → api → core`. `core` imports neither, and `cli` imports only `core`'s wizard entry.

## Workspaces

### `core/` — the library

No HTTP, no side effects at import time. Four entry points — `.`, `./templates`,
`./publish`, `./wizard` — and these modules:

- **wizard** — the `.wzd` language: `parse`, `format`, `lint`, `compileDocument`,
  and `WZD_COMPONENTS`, the catalogue the compiler, linter and editor all read
  instead of restating. **Browser-safe**, which is why the editor previews off
  the same code the renderer uses. See [markup.md](./markup.md).
- **templates** — the `TNode` interpreter (`renderTemplate`, `resolveStyle`).
  This is the compile *target*, not an authoring surface: `TemplateDoc`, the
  template JSON files, the registry and `/builder` were removed in the template retirement (2026-08-27).
- **render** — Playwright Chromium screenshot pipeline (`renderSlides`,
  `zipRun`, `installFontRoute`, `resolveImageUrls`). The Chromium is one shared
  browser that `useBrowser` hands to each render and counts; it closes after
  120 s with no render in use (and on SIGTERM), and the next render relaunches it.
- **publish** — the JPEG re-encode pass run once, on publish.
- **scrape** — RSS fetch + body fetch + keyword match (`searchArticles`,
  `pingSource`, and `fetchFeed`, which the Reader shares). Persists nothing.
- **reader** — the Reader's refresh (`refreshSources`) and its background loop
  (`startReaderSchedule`); see [The Reader](#the-reader).
- **storage** — SQLite CRUD for `posts`, `keywords`, `renders`, `sources`,
  `articles`, `feed_items`, `uploads`, `settings`.
- **themes** — JSON design-system loader (`loadTheme`, `listThemes`).
- **uploads** — image store paths, refs, Sharp normalization.

Exact signatures: [modules.md](./modules.md).

### `api/` — Fastify server

A thin HTTP layer over `@newspapper/core`: a folder per feature, each route
validated by its zod schemas, laid out in [modules-api.md](./modules-api.md)
([decision](./decisions-api.md)). Every route is behind the session guard except
`/api/health` and `/api/auth/*` (the vendored auth library, wired in
`api/src/plugins/auth/`; [decisions-accounts.md](./decisions-accounts.md)). SSE
is used for the three long operations, **search, render and the Reader's
refresh** ([sse.md](./sse.md)). It serves:

- `/api/*` — all endpoints ([api.md](./api.md), [api-renders.md](./api-renders.md), [api-reader.md](./api-reader.md))
- `/assets/fonts/*` — Inter TTFs (public)
- `/output/*` — rendered slide images (guarded)
- `/uploads/<ref>` — uploaded images (guarded). The render browser carries no
  session, so it does not fetch them: `core/src/render/uploads-route.ts`
  intercepts the request inside the browser and serves the bytes from disk.
- `/` — `ui/dist/` in production, when built

### `ui/` — Vite + React SPA

One `index.html`, one bundle, one React root in `src/main.tsx`. Astro was removed
in the move to Vite + React (2026-08-31) — every island was `client:load`, so there was no partial hydration
to lose, and the app is entirely behind auth with no SEO surface.
`vite.config.ts` carries the `@/*` → `ui/src/*` alias and proxies `/api`,
`/output`, `/uploads` and `/assets` to port 3001 in dev. The bundle is emitted to
`ui/dist/_bundle/` rather than Vite's default `dist/assets/`, because the API
already serves the repo's own `assets/fonts/` at that prefix.

Routing is hand-rolled in `src/router.tsx`, about 110 lines over `useSyncExternalStore`
and `history.pushState`. Six routes with no params and no data loaders did not justify
React Router, and several islands navigate with `window.location.assign`. One page at a
time can guard its way out (`guardLeaving`); links, Back and Sign out then go through it
([decision](./decisions-ui.md#leaving-the-editor-saves-first)).

The page map is in `src/routes.tsx`:

| Route | Sheet |
|---|---|
| `/` | the editor (fluid width) |
| `/posts` | post list — render, publish, export, delete |
| `/reader` | the Reader: rail · list · reading pane, plus the Search, Library and Sources views |
| `/settings` | default theme, and the account: password, the Ward link, signing out |
| `/login` | the app's own sign-in form and "Sign in with Ward" button — the one route outside the board |
| `/history` | redirect to `/posts` (kept since the page-map work of 2026-08-31) |
| `/articles` | redirect to `/reader` (2026-10-09) |
| `/kitchen-sink` | the proof sheet — **dev only**, see [chrome.md](./chrome.md) |

Every route but `/login` renders inside **one `<App>` element at one position**
in `routes.tsx`. That is load-bearing: React keeps an element's instance while
its type and position hold, so `layouts/App.tsx` and the `components/Sidebar.tsx`
tray inside it survive a navigation that only swaps `children`, and the tray's
health probe never restarts. This replaced Astro's `<ClientRouter />` plus
`transition:persist="sidebar"` — the persistence is now structural rather than a
directive. If a route component ever renders its own `<App>` again, the tray
silently starts remounting on every click.

Interactive UI is built from the `components/ui/` primitive library, which wraps
`@base-ui/react`. Conventions and the mark set: [chrome.md](./chrome.md).

The layout editor, `components/layout-editor/` (brief 22, 2026-12-03), is a folder
shaped like a library: one entry, `index.ts`, exports `LayoutEditor` and its props,
and every datum comes in through props. Its modules import only React,
`@use-gesture/react`, core's `wizard` and `templates`, the `components/ui/`
primitives, `lib/cn.ts`, the slide renderer in `editor/preview/` and
`editor/edits.ts` + `paths.ts`; nothing outside imports past `index.ts`. Two rules in
`.dependency-cruiser.cjs` hold both sides (its tests are exempt and use the app's
fixtures). Extracting it means moving the renderer and the two edit modules with it.

### `cli/` — the local CLI

`npm run generate` drafts a post as a `.wzd` file with Claude, through `claude -p` on the owner's Claude Code login,
and checks it with `@newspapper/core/wizard`; the owner imports the file from Posts. It runs under `tsx`, outside the
image. See [cli.md](./cli.md).

## How a post flows

```
write .wzd in the editor  (source pane · live preview · inspector · layout editor)
  → parse + lint + compile, in the browser, on every keystroke (forgiving path)
  → POST/PUT /api/posts { markup, theme }   — debounced autosave
        server derives title / description / keywords from <head>

POST /api/posts/:id/render (SSE)
  → parseOrThrow + compileDocument(doc, theme)      — the strict path
  → resolveImageUrls(root, uploadsBaseUrl)          — <Image src> refs → URLs
  → renderTemplate(root, {}, theme, {index,total,fontBaseUrl})  → HTML per slide
  → renderSlides(htmlList) via Playwright Chromium  → slide-NN.jpg (1080×1080)
                                                    + slides.json + caption.txt
  → recordRender() → a row in `renders`, dir output/YYYY-MM-DD-N/; removeOldRenders() → the older ones go

POST /api/posts/:id/publish
  → status = published, and the JPEG optimize pass runs unless the render's
    `optimized` flag is set; where that is not enough: api-renders.md, "Publish"

GET /api/posts/:id/export.zip
  → zipRun(outputDir) → fflate ZIP of the latest render
```

The source material path is separate and does not feed the render:

```
POST /api/scrape (SSE)   → searchArticles() over the enabled feeds, keyword-matched
                         → returns matches; persists nothing
POST /api/articles       → saves the one you picked into the library

POST /api/reader/refresh (SSE), or the background loop
                         → fetch each enabled feed (conditional GET), store new
                           items in feed_items, purge what the feeds dropped
                           past the retention window
POST /api/reader/items/:id/save → the item becomes an article, guid = its URL
```

## SSE protocol

The three long-running POST endpoints stream server-sent events (`progress`,
then `done` or `error`), which the UI reads with `fetch()`. The frame format,
and how the API's structure treats the streams (no response schema, no socket
timeout, ended when the server closes), are in [sse.md](./sse.md).

## The Reader

`core/src/reader/`. `refreshSources` fetches the enabled feeds four at a time
with the stored ETag and Last-Modified, stores the new items, then purges
([data-reader.md](./data-reader.md#feed_items)). It runs **one at a time per connection**: a call joins a run that
covers its feeds, so a manual refresh during a background one starts nothing new, and a feed that run didn't list
waits for its own. A failing source is recorded on its row and never stops the others.

`startReaderSchedule` runs it 15 s after boot, then every
`READER_REFRESH_MINUTES` measured from the end of the last run, so runs never
overlap; `0` turns it off. Its timers are `unref`'d and the server's `onClose`
stops it. **It assumes one API process**, which is true today: the container
runs a single `node api/dist/server.js`. Two would each run a loop against the same file. Settings:
[configuration.md](./configuration.md).

## Key constraints

- **The app calls no LLM, from any provider.** There is no compose step and no Ollama client. The local `cli/`
  drafts through Claude Code and never ships ([cli.md](./cli.md)).
- **Rendering is Chromium.** Satori/resvg were removed in v3; the interpreter
  produces HTML and Playwright screenshots it.
- **The renderer serves its own fonts from disk**, not over HTTP — `setContent`
  leaves the page on an opaque origin, so the API's CORS allowlist drops the
  font request. [Why](./decisions-engineering.md#the-renderer-serves-its-own-fonts-from-disk-not-over-http).
- **ESM throughout.** All workspaces are `"type": "module"`. Paths resolve from
  `import.meta.url`, never `process.cwd()`.
- **Deployed on the shared VPS** at `/newspapper/`, behind
  Caddy's `handle_path`, which strips the prefix before Fastify. Accounts are
  local, with Ward an optional second way in; the only other outside
  services are the RSS feeds. The browser-side URLs carry the base (`ui/src/lib/base.ts`); the server never sees it.
