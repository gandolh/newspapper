---
summary: The locked engineering calls — workspaces and ESM, pinned dependencies, SQLite, the UI's type copy, scrape requests on node:http rather than fetch (2026-11-06), and where project knowledge lives.
updated: 2026-12-22
---

# Decisions — engineering

Runtime and library calls. Three sibling pages hold the rest:
[decisions.md](./decisions.md) for product-shaping ones,
[decisions-security.md](./decisions-security.md) for the security posture, and
[decisions-tooling.md](./decisions-tooling.md) for how the repo itself is built,
formatted, linted and pinned. How the API is structured and validated is
[decisions-api.md](./decisions-api.md). The same rule applies to all of them: don't reopen
one without an explicit revisit and a [log.md](../log.md) entry.

Reasons marked _(reconstructed)_ were recovered from `log.md` and the git
history rather than recorded at the time.

## Templates are JSON documents, not code
**Status: superseded** by [The template system is removed](./decisions.md#the-template-system-is-removed) (2026-08-27). Kept for the reasoning.

_2026-06-10_ — Each slide variant is a `TemplateDoc` JSON file in
`assets/templates/warm-industrial/`, interpreted at runtime by
`@newspapper/core`.
Rejected: React components (v2) and Handlebars (v1). _(reconstructed)_ A visual
builder has to **read and write** templates, which rules out anything that is
only executable. This is what makes `/builder` possible at all.
See [design-systems.md](./design-systems.md), [data.md](./data.md).

## The builder preview is strict, and says so
_2026-08-27_ — An unknown theme token in the builder surfaces as a visible
warning on the offending node. It neither throws (which would make a
half-finished template uneditable) nor silently renders the literal string
(which is what it did until now).
Rejected: matching core's `resolveStyle`, which throws; and the previous silent
fallback. The failure this closes: the builder would happily preview a template
that the renderer refuses, so you could design something un-renderable and only
find out at export.

## use-gesture handles pointer interaction; anime.js handles motion
_2026-08-27_ — `@use-gesture/react` 10.3.1 (MIT, one dependency, peer dep React
≥16.8) normalizes the editor's pointer interactions: dragging a component from
the palette into a slot, and the resizable pane dividers.
Rejected: **native HTML5 drag-and-drop**, which gives a poor drag image,
awkward drop-target math, and no pointer/touch parity; and **hand-rolled
mousedown/mousemove/mouseup**, which means re-implementing pointer capture and
cleanup badly.

The two libraries do not overlap and neither is a substitute for the other:
use-gesture turns pointer events into coordinates and deltas, anime.js turns
values into animation over time. Nothing about this reopens
[the motion decision](#animejs-is-the-motion-engine-tailwind-bound-kits-are-references-only).

It also passes the test that **motion-primitives and smoothui failed**, and for
the same reason those were rejected: use-gesture ships no styles, no components
and no rendering opinions, so it brings no second styling system with it. A
library that only reads input is cheap in a way a component kit is not.

Constraint it does not relax: drops are still **slots between existing
children**, never free positions. The gesture changes how the drop is captured,
not the drop model — layout is flow, and
[absolute positioning is ruled out](./decisions-authoring.md#flow-layout-with-stacks--never-absolute-positioning).

## anime.js is the motion engine; Tailwind-bound kits are references only
_2026-08-27_ — Animation is `animejs` 4.5.0 (MIT, no dependencies,
framework-agnostic ESM). It animates DOM nodes, so at the time one import
served both an Astro `<script>` and a React island; since the move to Vite + React (2026-08-31) there are
only React components, and it has no opinion about how anything is styled.
Rejected: **motion-primitives** and **smoothui**. Both are shadcn-style
copy-paste React kits that require **Tailwind CSS** (v4 for smoothui) plus
**Motion**. The rejection's reason was "a second styling system": the UI was
CSS Modules + Base UI then. _2026-11-12_ — the Tailwind half no longer applies:
the UI is Tailwind 4 by the owner's call of 2026-11-09 ([decisions-ui.md](./decisions-ui.md)),
so a kit needing Tailwind is no longer a second system. The choice stands on its
other half: the kits also need **Motion**, a second animation engine beside
anime.js, which is the wrong trade for a fixed component set with two authored
moments. They stay useful as **pattern references** — read the interaction,
reimplement it on anime.js and the app's own tokens.
Standing rules: one authored motion moment per surface rather than scattered
hover effects, everything gated behind `prefers-reduced-motion`, and **no motion
inside the slide canvas** — the preview must never move in a way the renderer
cannot reproduce.

## The UI is a Vite + React SPA; Astro was removed

_2026-08-31 (the move to Vite + React, owner's request)_ — Astro's reasons to exist were all
unused here. Every one of the six pages mounted its island with `client:load`,
so there was no partial hydration to lose; five of six page files were 8-line
shells; the whole app sits behind auth with no SEO surface. All `.astro` totalled
360 lines, 290 of it in two files.

The two genuinely Astro-shaped things — `<ClientRouter />` and the tray's
`transition:persist="sidebar"` — existed to keep the sidebar mounted across
navigation. In an SPA the tray never unmounts, so both disappeared rather than
needing replacements. (Worth knowing: the first cut had each page render its own
`<App>`, and a DOM probe caught the tray remounting on every navigation — exactly
what `transition:persist` had prevented. One `<App>` element with only `children`
swapping fixes it, and the probe is the reason it was noticed.)

**Routing is ~110 hand-rolled lines** in `ui/src/router.tsx`, over
`useSyncExternalStore` on `window.location.pathname`. Rejected: **React Router**
(data APIs and an `<Outlet/>` tree that six param-less routes do not use) and
**wouter**. The decisive argument was not bundle size — `PostsIsland`,
`SessionMenu` and `lib/api.ts` all navigate with `window.location.assign`, and
the editor wrote `?post=` with its own `replaceState` (through the router since
2026-12-22). A router that owns history argues with all of that; one that reads `window.location` on demand does not.

The dev-only proof sheet is a Vite plugin serving a virtual module that resolves
to `export default null` under `vite build`. It has to be **structural** rather
than an `import.meta.env.DEV` branch: the proof island imports a stylesheet, so
dead-code elimination would drop the component and keep its CSS.

## The renderer serves its own fonts from disk, not over HTTP

Chromium rendered every slide in a serif fallback while the preview of the same
document showed Inter. The cause was **not** a timing race, which is what it
looked like: `page.setContent` leaves the document on an **opaque origin**, so
the `@font-face` fetch goes out with `Origin: null`. Font fetches are always
CORS-mode, the API's allowlist is the two UI origins, and the response came back
with no `Access-Control-Allow-Origin` — 200, all 407 kB, then discarded. That is
why the font looked served and the bug looked like a render bug.

`document.fonts.ready` alone fixes nothing here, and was measured not to: with
the CORS failure in place `document.fonts.status` was *already* `'loaded'`,
because a face that errors is a settled face. The render with the wait was
byte-identical to the one without.

So `core/src/render/fonts.ts` intercepts `**/assets/fonts/*` on the render
context and fulfils it from disk. **Rejected: inlining the TTFs as `data:`
URIs** — the interpreter injects all six Inter weights into every slide, ~547 kB
each as base64, so a self-contained slide would carry ~3.3 MB for a document
that measurably uses two or three faces (a face loads lazily). Interception has
the same properties — zero network, no CORS, no live API — with the HTML at
1.4 kB, and leaves `interpreter.ts`, shared with the preview, untouched. Cost:
**+26 ms per slide** (median 583 → 609 ms), which is Chromium rasterising Inter,
work it previously skipped by failing the fetch.

The guard, `core/src/render/fonts.test.ts`, compares a render against the same
slide with Inter renamed out of existence. Without Chromium it reports
**skipped**, not passed, banners to real stderr, and fails outright under `CI` —
see the log's "green because nothing ran".

## The UI keeps its own copy of the shared types
_2026-08-27_ — `ui/src/lib/types.ts` is a hand-maintained copy of
`core/src/types.ts`, minus the Node-side types (`Theme`,
`RenderTemplateOptions`).
Rejected: importing `@newspapper/core/templates` (which is genuinely
browser-safe and exports these types). `core` shipped raw `.ts` with no build step
(`tsc --noEmit`; since 2026-11-04 it also compiles to `dist/`, for production's
node alone), and while Vite resolves that through the `exports` field in
dev, the types fight the Astro production build. The copy is the cheaper side of
that trade.

**Correction, 2026-08-27.** This entry claimed "a guard test keeps it that way
rather than trust". There is no such test — grep for one and nothing comes back.
The copy held for 2.5 months on discipline alone, and then the schema work of 2026-08-27 changed
`Article` and added seven interfaces, at which point the mirror silently drifted.
The template retirement (2026-08-27) re-synced `ui/src/lib/types.ts` and added the guard
test this entry always claimed existed (`ui/src/lib/types.test.ts`).

## The default database path is overridable, and tests must override it
_2026-08-27_ — `getDb()` with no argument resolves `NEWSPAPPER_DB_PATH` first,
and only falls back to `repo_root/data/newspapper.db` when it is unset.
Found the expensive way. `api/src/server.test.ts` had set that env var since it
was written, and `defaultDbPath()` never read it — it resolved from
`import.meta.url` unconditionally. Every `npm test` run was therefore opening and
migrating the developer's real database while the test file's own comment
claimed "the DB is ephemeral". Harmless until the schema work of 2026-08-27 landed a v2→v3 migration
that drops `posts` and `articles`, at which point one test run destroyed the dev
database's contents. A regression test now asserts the override is honoured.

The general lesson is worth more than the fix: a test harness that *sets* an
environment variable is not evidence that anything *reads* it.

## Scrape requests use `node:http`, not `fetch`
_2026-11-06_ — `safeFetch` in `core/src/scrape/safe-url.ts` makes its requests
with `node:http` and `node:https`, through a small adapter that returns a web
`Response`, because their `lookup` option is the one place to decide which
address a socket connects to; Node's `fetch` takes no lookup. The adapter
does what `fetch` did for callers: it sends `Accept-Encoding: gzip, deflate`
(what Node 24's `fetch` sends), undoes gzip, deflate and br, gives a 204, 205
or 304 no body, and rejects on an abort. Rejected: the `undici` package, which
would let `fetch` take a lookup at the cost of a dependency
([decisions-hardening.md](./decisions-hardening.md#server-side-fetches-of-feed-chosen-urls-go-to-public-addresses-only)).

## SQLite (better-sqlite3) is the only datastore
_2026-06-10_ — `data/newspapper.db` holds the post history and settings; it is
auto-created and migrated on boot.
_(reconstructed)_ A single-user local app should not require a server process,
and the durable state is small.

## Knowledge lives in `corpus/`, not `docs/` <!-- lint-ok -->
_2026-08-27_ — The project wiki, brief archive, and change log moved to
`corpus/`, as a curated wiki: per-page `summary:`/`updated:`
frontmatter, a generated catalog, and a retrieval budget.
Rejected: keeping the flat `docs/` tree. That layout had no way to distinguish <!-- lint-ok -->
standing synthesis from work specs, and no frontmatter for an agent to triage
on — so every question cost a full-page read. See [../log.md](../log.md).
