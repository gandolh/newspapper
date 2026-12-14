# Task 31: Security updates: Chromium 160, Node 24.24.0, Debian 13 and the Reader's sanitizer

**Depends on:** Step 1 waits for my-personal-skills 70 (house-style 1.9.0); the other steps don't.

**Builder:** Opus: the slides are pixels from the browser being replaced.

**Before you start:** run `brief-board guide`.

## Context

Newspapper draws its slides with a Chromium twelve major versions behind, on a Node two security releases old and a Debian 12 that left regular support on 2026-07-11. This brief moves all three, updates the package that cleans feed articles, and takes `npm audit` from 53 findings to zero.

It comes from an audit of every dependency in the estate on 2026-12-12. A package moves for one of three reasons: a known fault, the end of its support, or a fix this repo needs. A newer version alone is not a reason.

## What reaches the running app

In the running app: `dompurify` (it cleans the HTML of articles from feeds), `fast-uri` (Fastify's address checks), and `glob` with `minimatch` under the static files plugin. The `dompurify` fault is in `SAFE_FOR_TEMPLATES`, which the Reader doesn't turn on. Most of the other findings are in the docs site's build.

## What changes

| Folder | `npm audit` today | After |
|---|---|---|
| root | 53 (2 critical, 24 high, 27 moderate) | 0 |

The After column was tested on a copy of each lockfile. On 2026-12-12 that lockfile also went through an install, the typecheck, the tests and a build in a container on Node 26.15.0; Task 32 has the result. No lint, no image build and no run on Node 24 yet; that is this brief's job.

| Package | Now | To | Where | Why |
|---|---|---|---|---|
| `@fastify/static` | 10.1.5 | 10.1.10 | `api/package.json` | brings `glob` 14 and `minimatch` 11, whose older versions a crafted pattern can exhaust |
| `better-sqlite3` | 12.10.0 | 13.2.0 | `core/package.json` | SQLite 3.54.1, prebuilt bindings (no install script needed), a fix for a start that can hang on a DNS lookup |
| `playwright` | 1.60.0 | 1.66.0 | `core/package.json` | Chromium 148 to 160 |
| `@playwright/test` | 1.63.0 | 1.66.0 | `package.json` | the same version as `playwright` |
| `@types/better-sqlite3` | 7.6.13 | 9.6.0 | `package.json` | goes with it |
| `dompurify` | 3.4.17 | 3.5.1 | `ui/package.json` | a bypass of `SAFE_FOR_TEMPLATES`, a mode this app doesn't turn on |
| `happy-dom` | 20.14.5 | 21.0.4 | `ui/package.json` | tests only: untrusted HTML could run code and reach files or the network |

Add to `overrides` in the root `package.json`, keeping the entries already there:

```json
{
  "sockjs": {
    "uuid": "^11.1.1",
    "websocket-driver": "^0.8.3"
  },
  "css-what": "^8.1.0",
  "typedoc": {
    "minimatch": "^11.0.12"
  }
}
```

- `sockjs`: the docs' dev server (`websocket-driver`, **critical**, `uuid`)
- `css-what`: a crafted CSS selector overflows the parser, under the docs' build tools
- `typedoc`: a crafted pattern exhausts `minimatch`, under the API reference generator

These follow inside the ranges the lockfile already allows: `body-parser` 1.20.9, `cross-spawn` 7.1.2, `fast-uri` 3.1.9 and 4.2.4, `follow-redirects` 1.16.3, `glob` 14.0.9, `http-proxy-middleware` 2.0.12, `image-size` 2.3.0, `joi` 17.13.9, `minimatch` 11.0.12, `serialize-javascript` 7.1.5, `terser` 5.51.4, `websocket-driver` 0.8.3, `ws` 7.5.15 and 8.23.2.

| Image | Now | To | Why |
|---|---|---|---|
| Node, in `infrastructure/Dockerfile` | 24.22.1 | 24.24.0 | two security releases (2026-11-10 and 2026-12-07): faults in the HTTP parser, HTTP/2 and TLS that a request can reach |
| Debian, both stages | 12 (`bookworm-slim`) | 13 (`trixie-slim`) | Debian 12 left regular support on 2026-07-11 |

## Decisions

All settled. None is open.

- **Chromium opens only the app's own slides**, so this is upkeep, not an open hole.
- **`happy-dom` 21 is tests only.** The sanitizer's own test keeps running in a real Chromium.
- **Node 26 comes next, in Task 32.** 24.24.0 is the safe stop on the way, and the fallback. Built in one run, the two need one image build, after Task 32.
- **If one new version breaks something a small change can't fix, leave that one at its old version**, finish the rest, and say so in the outcome and in a todo. Nothing here is worth a rewrite.
- **Never `npm audit fix --force`.** What it offers here are downgrades.

## What to do

1. House-style first, as its own commit: `npm run house-style:sync -- house-style-v1.9.0`, then `eslint` 10.17.0 and `typescript-eslint` 8.75.0 in the `package.json` beside it. Fix what the newer lint finds without lowering a rule.
2. Set the versions and the overrides above. Then `npm install --ignore-scripts`, and `npm update --ignore-scripts serialize-javascript postcss-selector-parser websocket-driver minimatch glob image-size uuid css-what`, because a plain install keeps the old copies the lockfile already holds. Then `npm audit fix --ignore-scripts`.
3. Install scripts: `npm install-scripts ls`, then `npm install-scripts deny better-sqlite3`. Version 13 ships its binding, so it needs no approval; delete an old `better-sqlite3@...: true` line from `allowScripts`. Then `npm ci`, which has to pass with `strict-allow-scripts=true`.
4. The image, as its own commit: the new Node and Debian in the files named above. The `npx playwright@1.60.0 install` line moves to 1.66.0 too: it has to match the package, or the app finds no browser. Then `grep -rn '24\.22\.1\|bookworm' --include='*.md' docs corpus/wiki README.md`: change the lines that say what runs today, and leave the dated ones.
5. Run `npm run gate` once, after the last change, and the docs build in `docs`.
6. Don't build the image: the controller does that after the hand-back.

## Files you OWN

- Every `package.json` named above, and `package-lock.json`
- `vendor/house-style/`, through the sync only
- `infrastructure/Dockerfile`
- `corpus/wiki/status.md`, the pages that name a version, `corpus/log.md`

## Files you must NOT touch

- The app's source, except where a new version's types or lint force a change. Name each one in the outcome.
- The lint rules and the compiler's flags, and any `.env`

## Acceptance

- `npm audit` reports 0, and `npm ci` passes with install scripts still blocked.
- The checks of the last step all exit 0, and the docs build reports no broken link.
- One real post rendered before and after: the slides compared side by side. Small differences in letter edges are fine; a line that wraps somewhere else isn't.
- The gate runs with Chromium present (`npm run gate`), so no render test is skipped.
- A feed article with an image, a table and a link reads as before.
- The controller's image build passes, its container answers its health check, and `node --version` in it says v24.24.0.
- The outcome names the owner step: deploy `newspapper` and its docs.
- `bash corpus/lint.sh` is clean.

## Outcome (2026-12-14)

Built in 12f3bae (house-style 1.9.0: `eslint` 10.17.0, `typescript-eslint` 8.75.0), ccd5c29 (the versions and the
overrides, `allowScripts`), f20df80 (the image, and the lines in README, `docs/` and `corpus/wiki/` that said what runs
today) and 6c43060 (typedoc keeps `minimatch` 10, below). No app source changed: the newer lint, types and packages
asked for nothing.

- **Versions:** every package in the table moved to its "To". The transitive ones are as listed, except `minimatch`,
  which resolved to 11.0.13 (inside the range). `npm ls` is clean, `react-router` included.
- **`npm audit`, root (the one lockfile):** 53 before, 2 after: both moderate, both `minimatch` 10.2.6 under
  `typedoc`. **Deviation:** the `typedoc > minimatch ^11.0.12` override broke the docs build (`TypeError:
  mini.matchOne is not a function`: typedoc 0.28.20, the newest, calls a function minimatch 11 made private). By the
  brief's own rule that override is left out: the lockfile nests minimatch 10.2.6 under `typedoc` (a plain install
  kept the hoisted 11 and left `npm ls` invalid, so `typedoc`'s lockfile entry was dropped and reinstalled). The two
  findings are accepted with the reason in [dependencies.md](../../wiki/dependencies.md) (not reachable: typedoc reads
  only our own entry points, at docs-build time), and the way out is the todo
  [typedoc-keeps-minimatch-10](../../todos/typedoc-keeps-minimatch-10.md).
- **Install scripts:** `npm install-scripts ls` named `better-sqlite3@13.2.0 (install: node-gyp rebuild)`. The old
  `"better-sqlite3@12.10.0": true` line came out by hand first (while `allowScripts` names the package, `deny` does
  nothing), then `npm install-scripts deny better-sqlite3` added `"better-sqlite3": false`. `npm ci` exits 0 with
  `strict-allow-scripts=true`, and the binding loads from the package's own prebuilds (SQLite 3.54.1).
- **Lint:** house-style 1.9.0 found nothing new: 0 errors, 316 warnings; `check-base-ui` 0 (its rule 18 finds no
  focus ring here).
- **Slides, Chromium 148 to 160:** one reference post in a scratch folder (four slides: Romanian diacritics, a list,
  two columns, stats, a quote, a flag and a snowflake emoji, theme `warm-industrial-1`), rendered through
  `compileDocument`, `renderTemplate` and `htmlToPng` before any package changed (Playwright 1.60.0, Chromium
  148.0.7778.96) and after (1.66.0, Chromium 160.0.8195.19). The slide HTML was byte-identical. `compare -metric AE`:
  slides 1, 3 and 4 0 pixels; slide 2 764 pixels, all in the snowflake's fallback glyph. Side by side, no line wraps
  elsewhere and the Inter text is the same. The laptop has no colour emoji font, so the flag draws as two "no glyph"
  boxes before and after; the image has its own fonts.
- **The Reader:** a feed article with an image, a table and links, cleaned by the real `sanitize.ts` (bundled by Vite
  as its test does) in Chromium, before (DOMPurify 3.4.17, Chromium 148) and after (3.5.1, Chromium 160): the cleaned
  HTML is byte-identical and its screenshot differs by 0 pixels. `sanitize.test.ts` ran in the gate.
- **Checks:** `npm run gate` exit 0 (typecheck, lint, format:check, conventions, `test:gate` with `CI=1`: 1159 tests
  in 105 files, none skipped, so Chromium was present; build; corpus lint). The docs build (`npm run docs
  --workspace=docs`) exit 0 with no broken link. `npm ci` exit 0.
- **Test count** (one Vitest run covers `core`, `api`, `ui` and `cli`): 1159 tests in 105 files.
- **The image:** both `FROM` lines are `node:24.24.0-trixie-slim`. The `prod` stage's Playwright `RUN` is byte for byte
  gazette's (`playwright@1.66.0`); its `FROM` matches gazette's again after Task 32 (gazette is on
  `node:26.15.0-trixie-slim`). ro-housing is paused and still on the bookworm, Playwright 1.60.0 prefix, so it shares
  no layer with this image until it moves too.
- **Not run here:** the image build, its health check, `node --version` in it and a render inside it: the
  controller's step.
- **Noticed:** DOMPurify drops a table's `<thead>` with its text (`thead` is in its default `FORBID_CONTENTS`), and the
  body cells of an unwrapped table run together with no space between them. Unchanged by this brief.

**Owner step:** from the vps-deploy checkout, `node cli.ts newspapper server` (it ships `newspapper-docs` with it),
once for Brief 31 and 32 together.
