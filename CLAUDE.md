# CLAUDE.md

Guidance for Claude Code sessions working in this repo.

## What this is

A local web app for writing an Instagram-style slide post by hand and compiling it to 1080×1080 JPEGs:

```
.wzd document  →  compile  →  HTML  →  Chromium  →  1080² JPEGs  →  publish / ZIP
```

A post is authored in [Newspapper Wizard](corpus/wiki/markup.md) markup in a split-screen editor (source · live canvas · inspector), with a full-screen layout editor for drag and drop. **The app calls no model.** One local command, `npm run generate`, can draft a post as a `.wzd` file with Claude through the owner's Claude Code login; the owner imports that file from Posts and edits it like any other. RSS is source material to write *from*: the Reader stores and shows what the feeds publish, Search scans them by keyword, and the library keeps what you save.

UI at `http://localhost:4321/newspapper/`, API at `http://localhost:3001`. Sign-in is local accounts (`npm run seed --workspace=api`) plus an optional "Sign in with Ward"; locally, Ward is the container in `wzd_auth/infrastructure/local`.

## Commands

```bash
npm install                      # one-time (+ npx playwright install chromium)
npm run check                    # before every hand-back: typecheck (core, api with tests, cli, ui, docs), lint, format:check, conventions, tests
npm run check:fast               # typecheck + ESLint on the changed files, no tests; the Stop hook runs it
npm run build                    # format:check → tsc core → tsc api → tsc ui → vite build
npm run dev                      # start API (3001) + UI dev server (4321)
npm run dev --workspace=api      # API only
npm test                         # vitest over core/**, api/**, ui/** and cli/**
npm run format                   # prettier, whole repo (house style, 120 columns)
bash corpus/lint.sh              # corpus health check (add --index to regenerate)
npx playwright test -c e2e/playwright.config.ts   # the browser specs (the Floor), on a stubbed API; see corpus/wiki/commands.md
node scripts/contrast.mjs        # contrast of the built tokens in both themes
npm run generate -- "<topic>" --slides 4   # draft a post with Claude (the owner's run: it spends the subscription's quota)

# Single test file
npx vitest run core/src/path/to/file.test.ts
```

`npm run check` keeps going after a failing step and prints one line per step, then the end of each failure. The whole output stays in `node_modules/.cache/check/last.log`, so read that log rather than running the gate again. While you work, `npm run check:fast` and any test file you touched are enough; run the full gate once, after your last change.

`check` sets `CI=1`, so the Chromium tests run (and fail when Chromium is missing). `npm run gate` is `check`, `build` and the corpus lint.

Every one of those coverages was, at some point, silently doing nothing — see Tests below.

## Architecture

Three app workspaces, dependency direction `ui → api → core`, plus a local CLI:

- **`core/`** (`@newspapper/core`) — the library: the `.wzd` parser/formatter/linter/compiler (browser-safe), the `TNode` interpreter, Playwright rendering, the publish-time JPEG pass, RSS search and the Reader's refresh, Sharp image uploads, SQLite storage, theme loading. Four entry points: `.`, `./templates`, `./publish`, `./wizard`.
- **`api/`** (`@newspapper/api`) — Fastify on 3001: all `/api/*` routes behind a session guard, SSE for the three long ops (search, render, the Reader's refresh), serves `/assets/fonts/`, `/output/`, `/uploads/<ref>` and `ui/dist/` in prod. It also runs the Reader's background refresh loop, which assumes one API process.
- **`ui/`** (`@newspapper/ui`) — a Vite + React SPA with a hand-rolled router: editor (`/`), `/posts`, `/reader` (`/articles` redirects there), `/settings`, `/login`. Astro was removed on 2026-08-31.
- **`cli/`** (`@newspapper/cli`) — `npm run generate`, run with `tsx` on the owner's machine. It calls `claude -p` and checks the reply with `@newspapper/core/wizard`, the only thing it imports. The `claude -p` runner sits in `cli/src/claude-print/` and imports nothing from newspapper. Not in the image. See [corpus/wiki/cli.md](corpus/wiki/cli.md).

One structural rule that is load-bearing: every route but `/login` renders inside **one `<App>` element at one position** in `ui/src/routes.tsx`. That is what keeps the sidebar tray mounted across navigation. A route that renders its own `<App>` silently breaks it.

See [corpus/wiki/architecture.md](corpus/wiki/architecture.md) for the full flow and SSE protocol.

## Data

| Path | Contents |
|------|----------|
| `data/newspapper.db` | SQLite (schema v11): `posts`, `keywords`, `post_keywords`, `renders`, `sources`, `articles`, `feed_items`, `uploads`, `settings`. Plus the auth library's `auth_*` tables (users, sessions, Ward links), outside the schema version. |
| `data/sources.json` | v2 residue — a one-time seed for the `sources` table. Nothing reads it afterwards. |
| `assets/design-systems/` | The three slide themes as JSON tokens |
| `assets/fonts/` | Inter TTFs, read off disk by the render browser |
| `ui/public/fonts/` | Archivo + Spline Sans Mono (app chrome), plus Inter for the preview canvas |
| `uploads/` | `originals/` + `normalized/` image store (`UPLOADS_DIR`) |
| `output/YYYY-MM-DD-N/` | Rendered JPEGs + slides.json + caption.txt |

`data/`, `uploads/` and `output/` are gitignored. The DB is auto-created and migrated on boot.

`posts.markup` is the source of truth; title, description and keywords are derived from the document's `<head>` on every write. Full schemas: [corpus/wiki/data.md](corpus/wiki/data.md), and [data-reader.md](corpus/wiki/data-reader.md) for sources, articles and feed items.

## Theme

**Two design systems, and they share nothing on purpose.**

The **slide themes** paint the 1080² artwork: `warm-industrial-1`, `-2`, `-3` — a family, not three designs, differing only in the primary colour. Tokens in `assets/design-systems/`. Inter lives in `assets/fonts/`, served to the render browser. See [design-systems.md](corpus/wiki/design-systems.md).

The **app chrome** is The Mechanical, a paste-up board. Tokens in `ui/src/styles/index.css` (Tailwind 4, `@theme`; light by default with a Light / Dark / System switch in Settings), faces in `ui/public/fonts/`. The canonical spec is [design.md](corpus/wiki/design.md) (§1–§4) + [design-components.md](corpus/wiki/design-components.md) (§5–§9) — a source comment citing "DESIGN.md §5" means the latter. What shipped: [chrome.md](corpus/wiki/chrome.md).

The `digital-broadsheet` theme was removed in v2; Satori/resvg rendering in v3; the JSON template system and `/builder` on 2026-08-27.

## Constraints / non-goals

- **The app calls no LLM, from any provider.** The Wizard pivot removed composing from the app. A post is written and edited by hand in [Newspapper Wizard](corpus/wiki/markup.md). There is no Ollama client left. Since 2026-12-02 the local `cli/` can draft a `.wzd` file through the owner's Claude Code login (`claude -p` on the subscription, never an API key); the editor, the API and the renderer still call nothing, and every draft is read and edited in the app before it renders ([decision](corpus/wiki/decisions.md#no-llm-in-the-product)).
- **Do not add** canvas, cheerio, Handlebars, inquirer, ora, axios, or Satori. Playwright and Sharp are ordinary dependencies of `@newspapper/core` — Chromium rendering and image normalization; see [dependencies.md](corpus/wiki/dependencies.md).
- **Dependency versions are pinned exactly.** No `^`, no `~`, anywhere.
- **ESM throughout.** `core`, `api`, `ui` and `cli` are `"type": "module"`. The one exception is the `docs` workspace (the Docusaurus site): Docusaurus's build fails with that field, so its package leaves it out, and its scripts are `.mjs` instead ([why](corpus/wiki/decisions-tooling.md#the-docs-workspace-is-the-one-package-without-type-module)). Paths must be resolved from `import.meta.url`, not `process.cwd()`.
- **`npm run build` runs `format:check` first**, and `npm run lint` covers all three workspaces. Both were enforced on 2026-08-31, after the linter was found to have enabled zero rules since the project began. Don't unwire either.

## Tests

Co-located `*.test.ts` under `core/src/`, `api/src/`, `ui/src/` and `cli/src/`, run with `vitest`. The CLI's tests use a fake runner and never call Claude. Prefer unit tests on parsing and filtering over snapshots of rendered images. Some tests launch real Chromium: the render, font and upload tests in core and api assert on real pixels, and `sanitize` in ui runs the Reader's sanitizer in a real page, because happy-dom only pretends to support it. All of them go through one guard, `core/src/render/test-support/chromium.ts`: without `npx playwright install chromium` they skip with a loud banner locally and **fail under `CI`**. `npm run gate` runs the full gate (build, test, lint, corpus lint) with `CI=1`, so a missing Chromium fails it; run it before a deploy. No GitHub workflows: the owner does not want GitHub-specific CI in the repo.

**Read [`corpus/wiki/green-because-nothing-ran.md`](corpus/wiki/green-because-nothing-ran.md) before you trust a green command.** That pattern — a tool reporting success while reaching nothing — has been hit eleven times in this repo: a DB path the tests set but nothing read, a `.gitignore` rule that would have hidden a module, a vitest `include` that omitted `ui/`, a workspace bundled but never typechecked, a formatter with no config, a test control that collapsed into its subject, an ESLint config with zero rules enabled, a test whose import resolved only through a hoisted optional dependency, an overflow check pointed at the document instead of the element it was about, a sanitizer test under happy-dom where DOMPurify reported support and sanitized nothing, and `tsc` in `core` and `api`, which excluded 49 test files. When a check passes, ask what it actually reached. (The page collects them; [`corpus/log.md`](corpus/log.md) has each in full.)

## Corpus (the project wiki)

Project knowledge and work live in [`corpus/`](corpus/), run as an
LLM-maintained wiki: **the human curates the sources and asks the questions; the
LLM curates the synthesis and tracks the work.** It is the durable counterpart to
`TodoWrite` (in-session only) and to chat (which evaporates) — a reusable finding
gets folded in here, not left in a transcript.

**[`corpus/index.md`](corpus/index.md) is the entry point; read it before
anything else.** Route with [`corpus/routing.md`](corpus/routing.md). Starting
cold, read [`overview.md`](corpus/wiki/overview.md) then
[`status.md`](corpus/wiki/status.md).

```
corpus/
  index.md     the catalog. Generated: `bash corpus/lint.sh --index`
  routing.md   which question goes to which layer
  lint.sh      health check; exits non-zero on findings
  log.md       append-only, chronological, newest last
  todos/       captured ideas, prose, pre-spec
  briefs/      work specs — todo/ · blocked/ · done/ · superseded/
  wiki/        the synthesis layer. The LLM owns this.
```

### The retrieval budget

A corpus exists to make an agent **cheaper**, not just better-informed.

1. Read `index.md`, then **at most 2–3 wiki pages**. Prefer a page's `summary:`
   line over opening it.
2. Needing a fourth is a **signal, not a licence**: a page is straddling topics
   and must split, or its `summary:` is not sharp enough. Fix the cause.
3. Never read `briefs/` or `todos/` wholesale. `wiki/status.md` holds a dated
   line per area and what is open; open a brief only for the spec that directs
   specific work.

### Rules

- **Every wiki page opens with frontmatter** — exactly `summary:` and `updated:`.
  The summary is written for an agent deciding whether to open the page, not as a
  title. `index.md` is generated from these; never hand-edit the catalog block.
- **One concept per file.** Split a page past ~200 body lines or straddling two
  topics, and cross-link. The linter enforces the cap. **Split rather than shave
  prose to fit** — a page hits the cap because a second subject has grown inside
  it, and trimming is how that subject stays hidden.
- **Briefs are immutable.** Numbers are stable — never renumber one when it
  moves. Don't edit a brief in `done/`; if later work undoes it, move it to
  `superseded/` with a one-line note. New work gets a new brief in `todo/`.
  A brief that waits on an outside condition sits in `blocked/` with a
  `**Blocked by:**` line under its title; it moves back to `todo/` only when
  the owner says so.
  Briefs run in number order; `wiki/status.md` doesn't list them.
- **Numbering restarted at 01 on 2026-11-02.** The seventy-one briefs before that
  were folded into the wiki and deleted; the last commit holding them is
  `5d71ed4` (`corpus/log.md`, "Briefs reset").
- **No comments** (house style rule 24): names, types and tests say what the
  code does. The history belongs in `corpus/log.md`, a "for now" in a corpus
  todo.
- **The LLM curates `wiki/` freely.** Rewrite a page as understanding improves;
  it is synthesis, not an append-only log. Stale phrasing is a bug, not history.
- **Standard relative markdown links**, not `[[wikilinks]]`.
- **Absolute dates** (`2026-08-27`), never "yesterday".
- **Never commit corpus changes unless asked.** The user controls when they land. The exception is a brief run, where each brief is committed with its corpus record.

### Source of truth, when things disagree

1. **The actual code** wins over any wiki claim.
2. A brief in **`done/`** wins over `wiki/` if the wiki hasn't caught up.
3. **`wiki/decisions.md`** and its siblings win over `wiki/status.md` for tech
   choices not formally revisited.

**Verify before quoting.** A page naming a path, function, or commit may have
drifted: check the path exists, grep the symbol, `git log` the hash. Never
recommend an action based on an unverified wiki claim about specific code.

### Maintenance rules

1. **Change route behavior** → update `corpus/wiki/api.md`.
2. **Change a schema** → update `corpus/wiki/data.md`.
3. **Add, remove, or rename a module** → update `corpus/wiki/modules.md` and `architecture.md`.
4. **Add or drop a dependency** → update `corpus/wiki/dependencies.md`.
5. **Change env vars or setup** → update `corpus/wiki/configuration.md` and `.env.example`.
6. **Lock a technical choice** → add an entry to the right decisions page, with what it rejected and why: `decisions.md` (product shape), `decisions-engineering.md` (runtime and library calls), `decisions-security.md` (auth and what is guarded), `decisions-tooling.md` (how the repo is built, formatted, linted, pinned).
7. **After any corpus change** → append one entry at the bottom of `corpus/log.md`:
   `## [YYYY-MM-DD] <kind> | <one-line summary>`, where kind is one of `done`,
   `todo`, `maintenance`, `decision`, `ingest`, `lint`, `incident`, `resume`.
8. **Add a wiki page** → give it `summary:` + `updated:` frontmatter and run `bash corpus/lint.sh --index`.
9. **Before committing corpus changes** → `bash corpus/lint.sh` must exit clean.

### Workflows

| Task | Do |
|---|---|
| Capture an idea | Write `todos/<slug>.md` with `title` / `created` / `status: open` frontmatter. One todo per file. |
| Promote to a brief | Next number across all three brief dirs, then `briefs/todo/<NN>-<slug>.md`: Context · Files you OWN · Files you must NOT touch · What to do · Acceptance. Mark the source todo `status: promoted`. |
| Finish a brief | `git mv` it to `briefs/done/` (keep the number), append an outcome note at move time, add a `log.md` entry, then **fold the durable findings into `wiki/`** — `status.md` always, plus the relevant concept page. **If a todo was promoted into it, delete that todo now** — the brief plus its outcome note is the provenance, and a `promoted` todo left behind reads as live work. |
| Ingest a finding | Update the affected wiki pages; create a page if the concept has none; cross-link from `index.md`; log an `ingest` entry. |
| Health check | `bash corpus/lint.sh`, then sweep by hand for contradictions, stale claims, orphan pages, and named-but-pageless concepts. Log a `lint` entry. |

### What NOT to put in the corpus

- Contents of `data/` or `output/` — both gitignored, ephemeral.
- In-progress task state — use TodoWrite. `corpus/` is for what outlives the session.
- One-session debugging notes — put them in the PR description.
- A code graph's output as fact. The corpus is the *why*; structural questions go to `grep`.

## brief-board

Brief progress goes on brief-board. Run `brief-board guide` before you
start or resume a brief, and follow it.
