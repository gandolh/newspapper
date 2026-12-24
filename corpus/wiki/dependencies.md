---
summary: What each workspace depends on and why that package was chosen over the alternatives.
updated: 2026-12-24
---

# Dependencies

Per-workspace. Versions are locked in `package-lock.json`.

## `core/` — `@newspapper/core`

| Package | Why |
|---------|-----|
| `better-sqlite3` | Synchronous SQLite for posts, sources, articles, feed items, settings. 13.2.0 since 2026-12-14 (SQLite 3.54.1): it ships prebuilt bindings, so `allowScripts` denies its install script. |
| `dotenv` | Loads `.env` at startup. |
| `fflate` | Pure-JS zip for `zipRun()` (no native binary needed). |
| `playwright` | Headless Chromium for 1080×1080 slide screenshots. Pinned to `1.66.0` in `core` (Chromium 160) since 2026-12-14. |
| `@playwright/test` | The browser specs in `e2e/` (dev dependency, root, since 2026-11-13): the Floor checks and the screenshot run. `1.66.0` since 2026-12-14, the same version as core's `playwright`, so both use one Chromium build (1259). |
| `entities` | Decodes HTML character codes in `stripHtml` and in the v9 migration. The version `rss-parser` installs. |
| `rss-parser` | RSS/Atom feed parsing (normalized items, zero-config). |
| `sharp` | Image normalization for uploads (auto-orient, downscale to 2160px, strip EXIF) and the optimization pass on publish. Pinned to `0.35.4`. Added 2026-08-27, when [the v2-era ban was lifted](./decisions.md#sharp-is-allowed-for-images-only) — that rule existed because the project had no images to process, and images are now a first-class component. The rest of the forbidden list (canvas, cheerio, Handlebars, inquirer, ora, axios, Satori) still stands. |

## `api/` — `@newspapper/api`

| Package | Why |
|---------|-----|
| `fastify` | HTTP server with schema-based request handling and plugin system. 5.12.5 since 2026-10-02, clearing its own advisories and, transitively, `find-my-way` and `fast-uri`. |
| `@fastify/cors` | CORS for dev-server proxy requests from port 4321 (the Vite dev server; Astro's until 2026-08-31). |
| `@fastify/static` | Serves `/assets/fonts/`, `/output/`, and `ui/dist/` in prod. Not used for `/uploads/` — that route resolves refs through the DB and streams the file itself. 10.x since 2026-10-02: 8.3.0 carried a static-plugin guard-bypass advisory class; the 8 → 10 major changed nothing newspapper relies on. |
| `@fastify/multipart` | Parses the single-file `POST /api/uploads` body, with a streaming 10 MB `fileSize` limit so an oversized upload is cut off rather than buffered. |
| `@newspapper/core` | All pipeline logic. |
| `zod` 4.6.7 | The route schemas: every route's params, query string, body and reply (2026-11-11, [decision](./decisions-api.md)), and `config.ts`'s parse of the environment. One copy in the tree (`npm ls zod`): eslint-plugin-react-hooks and knip resolve the same 4.6.7. MIT. |
| `@fastify/type-provider-zod` 1.0.3 | Fastify validates each request and encodes each reply with the route's zod schemas, and types the handlers from them. Its serializer can't run a `.transform()` backwards, so the reply schemas hold none (`app.schemas.test.ts`). MIT. |
| `@fastify/swagger` 9.9.3, `openapi-types` 12.1.3 | The provider's required peers, which npm installs: type-only weight here, since the API publishes no OpenAPI document. Pinned so the lockfile can't drift them. MIT. |
| `fastify-plugin` 6.0.1 | Lets the cross-cutting plugins (errors, the SSE close hook, auth, static files) reach the root instead of their own scope. Other `@fastify/*` packages carry their own copies (5.1.0, 6.0.0). MIT. |
| `close-with-grace` 2.5.0 | `server.ts`'s shutdown: on a signal it closes the server, lets requests finish and runs the `onClose` hooks, then exits (143 on SIGTERM, 130 on SIGINT, which `server.ts` keeps), or exits 1 after 10 s. MIT. |
| `vendor/ward/` (not an npm package) | The shared auth library, version 0.2.0, copied in whole (server bundle, types, README, LICENSE) and never edited; it needs no install and imports only `node:` built-ins. Upgrade by vendoring a newer build over it. It replaced the hand-written Ward client and its `jose` dependency (removed 2026-10-13, which was also the one unpinned version in the repo). |

## `ui/` — `@newspapper/ui`

| Package | Why |
|---------|-----|
| `vite` | Build tool and dev server (dev deps, with `@vitejs/plugin-react`). Replaced Astro in the move to Vite + React (2026-08-31) — every page was `client:load` behind auth, so nothing Astro offered was in use; [why](./decisions-engineering.md#the-ui-is-a-vite--react-spa-astro-was-removed). |
| `vendor/ward/` (not an npm package) | The same library's React bundle: the unstyled hooks behind the login page, the tray's session cell and Settings. The copy also holds the server bundle, which the UI never imports; both copies must stay the same version. |
| `react`, `react-dom` | The whole UI. Routing is ~110 hand-rolled lines in `ui/src/router.tsx` over `useSyncExternalStore`; **no router dependency** — see the decision above. |
| `@base-ui/react` | Pinned exactly at 1.9.0 (`ui`). Headless, accessible primitives behind the shared `components/ui/` library (Button, Input, Select, Toggle/Switch, Modal/Dialog, AlertDialog, Toast, RadioGroup/ToggleGroup, Tabs). Styling-agnostic — styled with Tailwind utilities over the app's own `@theme` tokens. |
| `@newspapper/core` | Types, plus the browser-safe `./wizard` subpath — the editor parses, lints and compiles with the same code the renderer uses. No Node APIs. |
| `@use-gesture/react` | Pointer gestures in the editor: the split-screen divider drag and slide reordering. Replaced a half-built HTML5 drag-and-drop; pointer events give one code path for mouse, touch and pen, and drag-and-drop cannot express a resize handle at all. |
| `tailwindcss`, `@tailwindcss/vite` | **4.3.5, exact (`ui`; the plugin also at the root, for the stylesheet tests and the knip check), added 2026-11-12.** The whole UI is Tailwind over the app's own closed `@theme` (no Preflight); one stylesheet, `ui/src/styles/index.css`. [Why](./decisions-ui.md#the-whole-ui-is-tailwind-4-over-base-ui). The lockfile holds the linux-x64 and win32-x64 `@tailwindcss/oxide` builds. |
| `clsx`, `tailwind-merge` | 2.1.1 and 3.7.0 (`ui`). `ui/src/lib/cn.ts`: joins class names and lets a later one win; told the app's token names (about 9 kB of JS, gzipped, with `clsx`). |
| `eslint-plugin-better-tailwindcss` | 4.10.0 (root, with the house style): unknown or deprecated classes and class order are errors. |
| `animejs` | **4.5.0, installed by the chrome build (2026-08-31).** Drives the two authored motion moments — the compile and the tissue hinge — and nothing else; the canvas never animates. MIT, no dependencies, framework-agnostic. Chosen over motion-primitives and smoothui, which require Tailwind CSS; [why](./decisions-engineering.md#animejs-is-the-motion-engine-tailwind-bound-kits-are-references-only). |
| `dompurify` | **3.5.1 since 2026-12-14; added by the Reader work (2026-10-09).** Sanitizes a Reader item's feed HTML in the browser, at render, against an allowlist (`ui/src/components/reader/sanitize.ts`); the app sets no CSP, so it is the only line of defence. **Not sanitize-html on the server:** DOMPurify parses with the browser's own parser, the one that then renders the result, so nothing can parse one way when cleaned and another when shown (sanitize-html uses htmlparser2); the stored HTML stays as the feed sent it, so the allowlist can change without rewriting rows; and the API stays free of an HTML dependency. When `DOMPurify.isSupported` is false it hands its input back untouched, so the Reader then shows `content_text` instead. Its test runs in **real Chromium**, not happy-dom: see the next row. |
| `happy-dom` (dev) | 21.0.4 since 2026-12-14. A DOM for the few UI tests that must really mount: an error boundary only works in a live render (`ErrorBoundary.test.tsx`, 2026-10-03), and the Reader's keys, routes and item body (2026-10-09). Opted into per file with `// @vitest-environment happy-dom`; every other test runs in node. **DOMPurify does not work under it** although `isSupported` is `true` ([why](./green-because-nothing-ran.md)), so a test that renders an item stubs the sanitizer. |

## `cli/` — `@newspapper/cli`

Added 2026-12-03 (brief 25). Not in the image: the Dockerfile copies `core`, `api` and `ui` only.

| Package | Why |
|---------|-----|
| `@newspapper/core` | The `./wizard` entry only: the parser, linter and formatter that check a draft, and the catalogue its prompt is built from. |
| `tsx` 4.22.1 (dev) | Runs `src/generate.ts` for `npm run generate`; the version `api` pins, so one copy is installed. |

Claude is reached through the owner's installed `claude` binary as a child process, not the Agent SDK, which would be a
pinned package for what one child process does ([cli.md](./cli.md)).

## Root dev deps

| Package | Why |
|---------|-----|
| `typescript` | Source language for all three workspaces, and since 2026-11-04 the compiler that builds `core` and `api` into the `dist/` production runs. |
| `tsx` | Dev runner: `tsx watch` for the API and `npm run seed`. **Not in the runtime image** since 2026-11-04, which installs production dependencies only and runs the compiled API under `node` ([why](./decisions-tooling.md#the-api-runs-built-javascript-started-by-node)). |
| `vitest` | Test framework (co-located `*.test.ts`). |
| `concurrently` | Runs API + UI dev servers in parallel (`npm run dev`). |
| `eslint`, `prettier` | Lint and format — both **enforced**: `npm run build` runs `format:check` first, and `npm run lint` covers all three workspaces. Until the tooling fix (2026-08-31) there was no Prettier config at all and `eslint.config.js` enabled **zero rules**; [why the current shape](./decisions-tooling.md#the-formatter-and-the-linter-are-enforced-and-configured-to-do-something). |
| `@eslint/js` | The recommended JS ruleset. Was a transitive dependency; declared explicitly by the tooling fix (2026-08-31) when the config started importing it. |
| `eslint-plugin-react-hooks` | Hook correctness in `ui/`. `rules-of-hooks` and `exhaustive-deps` are on and clean; the React Compiler rules (`set-state-in-effect`, `refs`) are errors since the hook-rules fix of 2026-08-31. |
| `@types/node`, `@types/react`, `@types/better-sqlite3`, `@types/react-dom` | Type declarations. |

## `docs/` — `@newspapper/docs-site`

The docs site, built by `npm run docs --workspace=docs` and never imported by
the app. Docusaurus 3.10 (`@docusaurus/core`, `preset-classic`, `faster`) with
`@easyops-cn/docusaurus-search-local` for offline search, and the two `@fontsource` faces for The
Mechanical. Pinned exactly, like everything else. It replaced Astro Starlight on
2026-10-19; `astro`, `@astrojs/starlight`, `sharp` and `cookie` left
with it (`core` and `api` declare their own `sharp`).

**cheerio arrives here transitively**, through `@docusaurus/plugin-content-blog`
(part of `preset-classic`, even with the blog off) and the search plugin. The
owner allowed that on 2026-10-19, for the docs workspace only: the forbidden
list above is the app's rule, and `core`, `api` and `ui` still may not depend on
cheerio. `npm ls cheerio` shows both paths, and both run through
`@newspapper/docs-site`.

**The root `overrides` move packages under the docs site's build** that its
own ranges hold back: `sockjs`'s `uuid` and `websocket-driver` (the dev
server), `css-what`, `postcss-selector-parser`, `serialize-javascript`,
`@docusaurus/core`'s `tinypool`, `parse5` and `domutils`. Never `npm audit fix --force`: what it offers
here are downgrades.

2026-12-15: `typedoc` was dropped from the docs site on the owner's call (brief 33), with the
`@newspapper/core` reference it generated; its nested `minimatch` 10 went with it and `npm audit` reported 0.

2026-12-24: `domutils` is the root's one entry under `dependencies`, a folder package of our own,
`vendor/domutils-compat/`, over the fixed 4.1.2 (brief 62). The override points every user in the docs build at it.
`npm audit` went from 33 high to 0. Why, how it got into the lockfile and when it goes:
[decisions-hardening.md](./decisions-hardening.md#the-docs-build-takes-domutils-41-through-a-package-of-our-own).

## What changed from v2

| Removed | Added | Reason |
|---------|-------|--------|
| `satori` | `playwright` | Chromium rendering replaces SVG-based Satori |
| `@resvg/resvg-js` | `fflate` | PNG-from-SVG gone; pure-JS zip instead of native binding |
| `cac` | `fastify` | CLI gone; HTTP server instead |
| `react` (render) | `@fastify/cors`, `@fastify/static` | No JSX rendering needed |
| `handlebars` | — | Compose prompt is a plain string |
| `openai`, `axios` | — | LLM calls were Ollama-only at the time, and are gone entirely since the Wizard pivot; HTTP is Node's own: `fetch`, and `node:http`/`node:https` for the scrape requests since 2026-11-06 ([why](./decisions-engineering.md#scrape-requests-use-nodehttp-not-fetch)) |

## Native build requirements

- **`better-sqlite3`** — C++ toolchain needed on source build; prebuilt binaries ship for common platforms.
- **`playwright`** — downloads Chromium on `npx playwright install chromium`; no toolchain needed at install time.
- **`sharp`** — prebuilt libvips binaries ship per platform (`@img/sharp-*`); no toolchain needed on the supported ones.

No Python. No system libraries beyond `libc`.
