---
summary: Dated snapshot (2026-11-07) of Newspapper, per area — the Wizard rebuild (2026-08-27 to 09-01), the 2026-09-27 improvements sweep (fixed 2026-10-02/03), local accounts with Ward as a second way in (2026-10-13), the Reader (2026-10-09, schema v6), the docs site on Docusaurus and the wax fix (2026-10-19), the API on built JavaScript under node (2026-11-04), the galley painting its own text selection (2026-11-05), feed fetches connecting only to the address they checked and text selections in non-photo blue (2026-11-06), the README's editing GIF retaken (2026-11-07), the API in the house code structure (2026-11-11); what is deployed (the accounts) and what may not be (the Reader), the owner's next steps, the green-because-nothing-ran thread, and the known strays. The Contact sheet redesign (brief 12, built 2026-11-13: a paper band, one working slide over a contact strip, a phone bottom bar, 12px sentence-case labels, the grid under the stage only) awaits a deploy.
updated: 2026-12-28
---

# Status — 2026-11-06

`origin/main` is at `b3c2ac6`; the local commits after it (`5d71ed4` and the
briefs reset) are not pushed. `npm test` passed 908 tests in 76 files on
2026-11-04, and brief 03 added four to the galley's Chromium test;
`npm run gate` runs build, tests, lint and the corpus lint with `CI=1`. There is
no GitHub CI, by the owner's choice (2026-10-04). Brief numbering restarted at
01 on 2026-11-02 (see [../log.md](../log.md), "Briefs reset"). Brief 06,
[a post as a video](../briefs/blocked/06-a-post-as-a-video-with-hyperframes.md), was
filed on 2026-11-09 and is blocked since 2026-11-10: the owner wants no video
export yet. Before it,
brief 01 retook the README's editing GIF on 2026-11-07, after briefs 03 and 05
changed how a selection paints. Brief 07 (Base UI 1.9.0) was built on 2026-11-10 and awaits a deploy, and brief 08 (the house-style harness) on 2026-11-11, and brief 09 (Base UI by the conventions) on 2026-11-11, which awaits a deploy with them. Briefs 07 to 11 (Base UI 1.9.0, the house-style harness, Base UI by the conventions, the UI on Tailwind, the API in the house structure) were filed on 2026-11-10 from the owner's calls of 2026-11-09, and were revised to the owner's grilling of 2026-11-10, with a redesign brief (12) added; see [../log.md](../log.md). Brief 15 (built 2026-11-24, awaits `node cli.ts newspapper server`) closes Chromium after 120 s with no render. Brief 16 (built 2026-11-24, same deploy) moves the Chromium layers into a prefix shared with ro-housing and gazette, pins the base and sets `MALLOC_ARENA_MAX=2`; see [image.md](./image.md). Nothing is open in
[open-questions.md](./open-questions.md): how a selection inside the waxed
element shows was settled on 2026-11-06 (non-photo blue) and built the same day.

## By area

- **Dependencies** (2026-12-14, [brief 31](../briefs/done/31-security-updates-chromium-160-node-24-24-0-debian-13-and-the-readers-sanitizer.md) and [brief 32](../briefs/done/32-node-26-15-0-and-npm-11-21-3-in-the-image-and-locally.md), awaiting one `node cli.ts newspapper server`): Chromium 160 (Playwright 1.66.0), `better-sqlite3` 13.2.0, DOMPurify 3.5.1, house-style 1.9.0, and Node 26.15.0 with npm 11.21.3 (`.nvmrc`, `engines`, the image on Debian 13). `npm audit` reports 0: the docs site dropped `typedoc` and its `@newspapper/core` reference on 2026-12-15 ([brief 33](../briefs/done/33-the-docs-site-drops-typedoc.md), awaiting `node cli.ts newspapper-docs deploy`). The slides render as before. Six advisories against `domutils` came after that; since 2026-12-24 the docs build takes the fixed 4.1.2 through [a package of our own](./decisions-hardening.md#the-docs-build-takes-domutils-41-through-a-package-of-our-own) ([brief 62](../briefs/done/62-the-docs-build-takes-domutils-through-a-layer-of-our-own.md)), the audits report 0 again, and the built site is byte for byte the same, so nothing needs a deploy. `hast-util-raw` is 9.2.2 since 2026-12-25 ([brief 65](../briefs/done/65-the-raw-html-parser-moves-to-9-2-2.md)), which keeps the text that ends a block of raw HTML.
- **The editor says less** (2026-12-02, brief 18, awaiting a deploy with briefs 19 and 20). **The Post fields are out of the inspector** (2026-12-02, brief 20): the title is renamed in place in the doc bar, Description, Keywords, Date, Caption and Hashtags sit behind a Post details popover, and the starter's cover heading is `{title}`. **Every slide sits side by side** (2026-12-02, brief 19): the contact strip and the working slide are gone; labels 1/3, a three-dot menu per slide and an Add slide tile replace them. The palette, empty-selection, prop and image hints are gone, and the markup's 13 messages lost their em dashes. The other Change findings (23) still wait in [the todo](../todos/unslop-the-ui.md) for the owner's go. **A drop on a block's side splits it into columns** (2026-12-02, brief 21, awaiting a deploy with brief 22): a side drop wraps the block in a `Row`, a top or bottom drop on a `Row` cell wraps it in a `Stack`, and a move unwraps the propless container it left. **Drag-and-drop moved into a full-screen editor view** (2026-12-03, brief 22, awaiting a deploy with briefs 18-21): a double-click on the stage or Edit layout in a slide's menu opens one slide at ½ with the palette beside it, where every drag happens; the main stage only selects, the right column holds the inspector alone, and a cell can reorder inside its own full `Row`. The view is `ui/src/components/layout-editor/`, behind its `index.ts`. **Text is edited in place there** (2026-12-03, brief 23, awaiting a deploy with briefs 18-22): a double-click on a text block in the view, or on one on the main stage, which opens the view already editing, types into the block; Enter or leaving commits, Esc restores. A block that is just `{title}` edits the post title everywhere and shows a "Post title" mark. **A `.wzd` file is imported from Posts** (2026-12-03, brief 24, awaiting a deploy with briefs 18-23): an Import .wzd button reads one or more files, refuses one over 256 KB, one that is not UTF-8 or one with no `<body>`, formats the rest and creates posts in the default theme; one file opens in the editor, several stay on Posts. Lint errors do not stop an import. The code is `ui/src/components/posts/importWzd.ts`. The README's editor images wait for a retake ([todo](../todos/retake-the-readme-images.md)).
- **A local CLI drafts a post with Claude** (2026-12-03, brief 25, ready for the owner's test, never deployed): `npm run generate -- "<topic>"` calls `claude -p` on the owner's Claude Code login, checks the reply with the wizard's linter, retries with the findings, and writes `drafts/<date>-<slug>.wzd` for Import .wzd. The app still calls no model. See [cli.md](./cli.md).
- **AI tells in the UI text and look** (researched 2026-12-01, brief 17; the editor's rows built in brief 18; every other row built 2026-12-11 in [brief 26](../briefs/done/26-unslop-the-rest-of-the-ui.md), awaiting `node cli.ts newspapper server`). Straight quotes, a board-style toast, a left-aligned empty state without an icon; see [ai-tells.md](./ai-tells.md).
- **The Wizard rebuild** (2026-08-27 to 2026-09-01). A post is a
  [Newspapper Wizard](./markup.md) document written in a split-screen editor and
  compiled to 1080² JPEG slides, with no model anywhere. The template system,
  `/builder` and the AI surface are gone; three slide themes form one family
  ([design-systems.md](./design-systems.md)).
- **Saving, rendering and publishing have a checked model** (2026-12-22, [brief 37](../briefs/done/37-a-checked-model-of-saving-rendering-and-publishing-a-post.md)): the `verify-publish` skill. The code broke seven rules, each replayed. [Brief 42](../briefs/done/42-publish-refuses-slides-with-an-older-text.md) fixed the first (Publish refuses slides with an older text, awaiting `node cli.ts newspapper all`), and [brief 44](../briefs/done/44-a-post-that-was-written-once-exists-once.md) another (a first save whose answer is lost no longer makes a second post, same deploy). [Brief 43](../briefs/done/43-a-save-refused-by-a-closed-session-keeps-the-text.md): a save refused by an ended session stays in the editor (same deploy as 42 and 44). [Brief 45](../briefs/done/45-a-failed-save-is-tried-again.md): a failed save is tried again by itself (same deploy). [Brief 38](../briefs/done/38-leaving-the-editor-saves-what-you-typed.md): a link, Back and Sign out save first, and a dialog asks when that fails ([decision](./decisions-ui.md#leaving-the-editor-saves-first); same deploy). [Brief 48](../briefs/done/48-a-post-that-did-not-open-is-not-a-new-post.md): a post that fails to load shows why, with "Try again", and saves nothing (awaiting `node cli.ts newspapper deploy`). [Brief 46](../briefs/done/46-renders-of-one-post-take-turns.md): renders of one post take turns (awaiting `node cli.ts newspapper server`). [Brief 47](../briefs/done/47-a-slide-is-made-smaller-once.md): a slide is made smaller once (same deploy). All seven are fixed. The main flows are charts in [user-flows.md](../../docs/user-flows.md).
- **A failed load keeps the list you see** (2026-12-23, [brief 40](../briefs/done/40-a-failed-load-keeps-the-list-you-see.md), awaiting `node cli.ts newspapper deploy`): Posts, the sources and the library show an error with "Try again" when the first load fails, and keep the old list when a later one does. With only the renders failed, a card reads "Render unknown" and Export and Publish stay off.
- **A render takes any date and says why it failed** (2026-12-23, [brief 52](../briefs/done/52-a-render-takes-any-date-and-says-why-it-failed.md), awaiting `node cli.ts newspapper all`): `22/12/2026` renders, and a failed render or search reads as a sentence.
- **A new render removes the older ones** (2026-12-23, [brief 59](../briefs/done/59-a-new-render-removes-the-older-ones.md), awaiting `node cli.ts newspapper server`): a post keeps its newest render and the published one. The older ones of today go with the next render of their post. See [api-renders.md](./api-renders.md#render-sse).
- **A deleted draft takes its slides with it** (2026-12-25, [brief 63](../briefs/done/63-a-deleted-draft-takes-its-slides-with-it.md), awaiting `node cli.ts newspapper server`): a published post's slides stay on the disk, and so does what was left behind before. The guide says so too ([brief 64](../briefs/done/64-the-guide-says-which-renders-stay.md)). See [api-renders.md](./api-renders.md#a-deleted-draft-takes-its-slides-with-it).
- **A render that can't be written leaves no folder** (2026-12-28, [brief 66](../briefs/done/66-a-render-that-cannot-be-written-leaves-no-folder.md)): on a full disk the render removes the folder it made, and the server's log has the disk's own error. Folders that earlier failures left stay. See [data.md](./data.md#output-directory).
- **A render needs all of its pictures** (2026-12-23, [brief 53](../briefs/done/53-a-render-needs-all-of-its-pictures.md), awaiting `node cli.ts newspapper all`): a missing picture is named with its slide, and a web address as `src` is an error in the editor.
- **A search finds letters with and without marks** (2026-12-23, [brief 56](../briefs/done/56-a-search-finds-letters-with-and-without-marks.md), awaiting `node cli.ts newspapper all`): `stiri` finds `știri` in every search, and Posts has a chip for every keyword.
- **A note already in the library stays** (2026-12-23, [brief 57](../briefs/done/57-a-note-already-in-the-library-stays.md), awaiting `node cli.ts newspapper deploy`): saving an item that was saved elsewhere never replaces its note unseen.
- **An old window asks before it replaces a newer text** (2026-12-24, [brief 60](../briefs/done/60-an-old-tab-does-not-replace-a-newer-text.md), awaiting `node cli.ts newspapper all`): a save names the version it began from, and on another one the editor asks: "Load the newer text" or "Keep mine".
- **Deleting in the editor offers Undo** (2026-12-23, [brief 58](../briefs/done/58-deleting-in-the-editor-offers-undo.md), awaiting `node cli.ts newspapper deploy`): a delete can be taken back for 8 seconds.
- **An item goes thirty days after its feed dropped it** (2026-12-24, [brief 61](../briefs/done/61-an-item-goes-thirty-days-after-its-feed-dropped-it.md), awaiting `node cli.ts newspapper all`): one short answer from a feed deletes nothing any more. Schema v11 runs at the first boot; what the code before it does there is in [migrations.md](migrations.md).
- **An old item doesn't come back unread** (2026-12-23, [brief 55](../briefs/done/55-an-old-item-does-not-come-back-unread.md), awaiting `node cli.ts newspapper server`): an item stays, read or unread, for as long as its feed lists it. Schema v10 runs at the first boot, and the code before it runs on a v10 database.
- **A new feed is added once and read at once** (2026-12-23, [brief 54](../briefs/done/54-a-new-feed-is-added-once-and-read-at-once.md), awaiting `node cli.ts newspapper all`): a feed you already have is named, and a new one shows its items without waiting for the next round.
- **A slide says when its text doesn't fit** (2026-12-23, [brief 51](../briefs/done/51-a-slide-says-when-its-text-does-not-fit.md), awaiting `node cli.ts newspapper all`): a long word goes on to the next line, on slides and in the Reader's titles, and the preview marks a slide whose text the render cuts.
- **The lists show everything you kept** (2026-12-23, [brief 50](../briefs/done/50-the-lists-show-everything-you-kept.md), awaiting `node cli.ts newspapper all`): "Load more" under Posts, the library and the image picker, "Edit note" on an article past the newest 100 shows its note, and the searches find `Știrea` for `știrea`.
- **A field does not zoom the page on an iPhone** (2026-12-23, [brief 41](../briefs/done/41-a-field-does-not-zoom-the-page-on-an-iphone.md), awaiting `node cli.ts newspapper deploy`): below 860px fields are 16px.
- **Reader text shows letters, not codes** (2026-12-23, [brief 39](../briefs/done/39-reader-text-shows-letters-not-codes.md), awaiting `node cli.ts newspapper all`): schema v9 repairs the stored feed text and saved articles at the first boot.
- **A deleted source stays deleted** (2026-12-22, [brief 49](../briefs/done/49-a-deleted-source-stays-deleted.md), awaiting `node cli.ts newspapper server`): the first sources are inserted only into a new database or one older than version 3.
- **The chrome** (2026-08-31, finished 2026-09-01). The Mechanical: a paste-up
  board with a two-course tray under 640px ([chrome.md](./chrome.md)). Since
  2026-10-19 the galley's wax is one run laid under the text, so it no longer
  covers letters; since 2026-11-05 the galley paints a text selection too, at
  the text's height, where the textarea's `::selection` used to hide the
  selected text. Since 2026-11-06 every text selection in the chrome is
  non-photo blue under graphite, not wax, and in the galley it lies over the
  element's wax, so a selected word inside the selected element shows its
  extent.
- **Tooling** (2026-08-31). Vite + React replaced Astro; the formatter and the
  linter actually run, and `npm run build` runs `format:check` first
  ([decisions-tooling.md](./decisions-tooling.md)). Since 2026-11-11 the repo is on the
  house style: the vendored `house-style` 1.0.0 configs, one reformat (double quotes, width 120),
  `tsc` reading the 49 test files it used to skip, named exports, and `npm run check` /
  `check:fast`. `noUncheckedIndexedAccess` is on in `tsconfig.base.json`, for every workspace, since 2026-12-16
  ([brief 28](../briefs/done/28-indexed-reads-are-checked-in-core.md), [brief 29](../briefs/done/29-indexed-reads-are-checked-in-the-api-and-the-cli.md), [brief 30](../briefs/done/30-indexed-reads-are-checked-in-the-ui-and-the-flag-moves-to-the-base.md), awaiting `node cli.ts newspapper server`),
  and `no-unnecessary-type-assertion` is an error again. Since 2026-12-20 the root `typecheck`, so `check` and `gate`,
  also runs the `docs` workspace, which sets the flag in its own tsconfig ([brief 34](../briefs/done/34-the-docs-workspace-joins-the-typecheck.md)). Follow-up count, measured 2026-11-11:
  `exactOptionalPropertyTypes` would report 23 (`core` 5, `api` 12, `ui` 7). Both checkers run
  `--warn-only`: `check-base-ui` reported 43 (rule 5) until brief 10, which took it to 0 and dropped the flag,
  `check-structure` reported 50 errors (rule 2: 1, rule 3: 7, rule 6: 42) and 6 warnings (rule 11) until
  brief 11, below.
- **The UI is Tailwind 4** (2026-11-12, brief 10). All 43 stylesheets are gone: one `ui/src/styles/index.css`
  over Base UI, the 56 tokens in a closed `@theme`, no Preflight, the root size on `body`. The looks are unchanged
  (before and after screenshots at 1280 and 390 px), and the chrome has a Light / Dark / System switch in Settings
  (light on a first visit, kept on the device; the slide canvas never follows). Built CSS 61.9 kB to 52.7 kB (11.1 to
  10.4 kB gzipped), JS 206.7 to 217.2 kB gzipped. `check-base-ui` runs strict. Decisions:
  [decisions-ui.md](./decisions-ui.md).
- **The Contact sheet** (2026-11-13, brief 12; the owner approved the direction on the estate redesign board). The chrome
  is redrawn inside The Mechanical: tokens first (a deeper board, the `field-edge`, the 4/8 spacing names, a 56px tray), then
  one commit per screen. The tray and the document bar are one paper band, with a bottom bar of the four places on a phone
  (below 860px); the editor shows every slide side by side on the stage at one integer scale (brief 19), with the galley,
  stage and a self-scrolling right column sized to the viewport; Posts and the Reader are card pages. Labels are 12px
  sentence-case Archivo, with icons for states; the grid prints under the stage only. The slide canvas, the preview and
  the render are untouched, and `SourcePane.wax.test.ts` and the preview-parity test pass in both themes. Contrast: 30
  pairs, text minimum 5.05:1 light and 5.30:1 dark (`scripts/contrast.mjs`). The Floor is a Playwright suite in `e2e/`
  ([commands.md](./commands.md)). Built CSS 56.7 kB (11.5 kB gzipped), JS 221.1 kB gzipped. Decisions:
  [decisions-ui.md](./decisions-ui.md); the system: [design.md](./design.md), [design-components.md](./design-components.md).
  The README's images show the old chrome and are stale; a retake is an owner step. Awaits a deploy (`server`).
- **The API's structure** (2026-11-11, brief 11). `api/src` is in the estate's
  code structure: `server.ts` listens, `app.ts` builds, `config.ts` alone reads
  the environment, the plugins are `fastify-plugin` wrapped, and each feature is a
  folder whose routes validate their input and encode their replies with zod
  ([modules-api.md](./modules-api.md), [decisions-api.md](./decisions-api.md)).
  `check-structure` runs strict: 0 errors (from 50) and 3 rule-11 warnings in
  `ui`. The error handler now covers every route (a route's 500 used to send its
  message), publish no longer sends a server path, a malformed body is a 400
  rather than stored or a 500, and the SSE streams end when the server closes.
  Built and checked locally; it ships with the next deploy.
- **Hosting.** It runs on the shared VPS at `/newspapper/` behind Caddy, which
  strips the prefix; the UI builds every browser URL with the base.
- **The 2026-09-27 sweep** (fixed 2026-10-02 and 2026-10-03). The guard decides
  from the matched route; RSS fetches go to public addresses only and are
  capped; 5xx bodies are generic and a JWKS outage fails closed; migrations are
  transactional, editor saves single-flight and render directories reserved;
  the render browser can't leak or hang; list routes are O(1) queries and the
  grid loads small thumbnails; the parser caps nesting and the editor has an
  error boundary; one module owns the repo root
  ([decisions-hardening.md](./decisions-hardening.md)). Since 2026-11-06 a
  feed fetch also connects only to the address it checked, through
  `node:http` with a vetting lookup, which closes the DNS-rebinding gap the
  sweep had accepted.
- **Accounts** (2026-10-13; ward-auth 1.4.0 since 2026-12-25, awaiting a deploy; 1.3.0 on 2026-12-21; 1.1.0 since 2026-11-19:
  Link and Unlink Ward ask for the password, a Username card renames the
  account, a look-alike name is refused). Local accounts on the shared ward-auth library
  (vendored 1.4.0), with "Sign in with Ward" when configured; identity was
  Ward's alone from 2026-09-06 until then
  ([decisions-accounts.md](./decisions-accounts.md)). Local dev signs in with a
  seeded account or through a local Ward
  ([configuration.md](./configuration.md#local-sign-in)).
- **The Reader** (2026-10-09). Feed items are stored (schema v6) and refreshed
  in the background, and `/reader` reads them in three panes with Search,
  Library and Sources as its views; `/articles` redirects there
  ([data-reader.md](./data-reader.md), [api-reader.md](./api-reader.md)).
- **Runtime** (2026-11-04). The container runs built JavaScript under plain
  `node` (`node api/dist/server.js`): `core` and `api` compile with `tsc`, and
  the image has no npm, no tsx and no dev dependencies. Idle memory measured
  locally went from 175 MiB to 87 MiB
  ([decisions-tooling.md](./decisions-tooling.md#the-api-runs-built-javascript-started-by-node)).
  The seed in the container is `node api/dist/seed.js`.
- **Docs site** (2026-10-19). Docusaurus at `/newspapper/docs` with the same
  URLs; its sync publishes every wiki page. `vps-deploy` flipped the stack to
  Docusaurus the same day.

## Deployed, and not

**The accounts change is in production.** Ward's record of the cutover
(2026-10-13) says production newspapper serves its own `/auth/session` with
Ward enabled. Whether the Reader, on `main` since 2026-10-09, went out with that
deploy is not recorded here; the README still calls it undeployed. Check
production's schema version (`PRAGMA user_version`, 6 with the Reader) before
assuming either way. The docs site and the wax fix (2026-10-19) came after, and
are built and checked locally only, as are the built-JavaScript runtime
(2026-11-04), the galley's text selection (2026-11-05), the connect-time
address check on feed fetches and the blue selections (2026-11-06), and the
smaller image (2026-11-24, [image.md](./image.md); ships with `server`).

## Next (owner)

- **Try `npm run generate` once** (brief 25), signed in to Claude Code: `npm run generate -- "Sample City's trams will run all night from January" --slides 4` from the repo root, then Import .wzd on Posts. It spends subscription quota; what to check is on the board ticket.
- **Confirm the Reader in production**, or deploy it: the v6 migration runs on
  boot, so back the database up first. The background refresh then starts 15 s
  after boot and fetches every enabled feed every 30 minutes
  (`READER_REFRESH_MINUTES`).
- **Deploy the docs site, the wax fix, the built-JavaScript runtime, the
  galley's text selection, the connect-time address check and the blue
  selections** from `vps-deploy` (`node cli.ts newspapper all`), then check the
  container's idle memory on the box against the 138 MB it held on
  2026-11-04; in the editor, select a word inside the selected heading (it
  shows on blue with its exact extent, inside the yellow run) and some text in
  the inspector (the same blue); and refresh the Reader once: every enabled
  feed should still fetch.
- **Deploy the API's new structure** (brief 11): `node cli.ts newspapper
  deploy` from the vps-deploy checkout. The Dockerfile is unchanged (`CMD` still
  `node api/dist/server.js`); the image build was not run locally. After it,
  `docker stop` should end the container at once with exit 143, and a render,
  a search and a Reader refresh should still stream to their end.
- **vps-deploy's `cutover-oidc.ts` seeds through `npm run seed` inside the
  container**, which needs tsx and no longer works there. Its command becomes
  `node api/dist/seed.js`; that change belongs to vps-deploy.

## The thread worth reading first

[green-because-nothing-ran.md](./green-because-nothing-ran.md) — ten times a
tool in this repo reported success while reaching nothing. A DB path the tests
set but nothing read; a `.gitignore` rule that would have hidden a module; a
vitest `include` omitting `ui/`; a workspace bundled but never typechecked; a
formatter with no config; a test control that collapsed into its subject; an
ESLint config with **zero rules enabled**; and a test whose import resolved only
through a hoisted optional dependency.

Most of this project's real defects were not in the code. They were in the
things that were supposed to be checking it.

## The Wizard pivot

What it removed, added and carried over: [status-wizard-pivot.md](./status-wizard-pivot.md).

## Known strays

Found while writing the docs, and **all but two are now resolved.** Deleted
2026-08-31: a v2/v3 build-plan tree, an Ollama-only compose file, a root
`tsconfig.json` extended by nothing and pointing at a root `src/` that held no
files, and the resolved resume document. The dead-config cleanup (2026-08-31) then took the code half —
`loadConfig()` and its seven inert variables, and `api`'s unrunnable `start`
script.

What is left is genuinely benign:

| Stray | What it is |
|---|---|
| `api/src/server.ts` | The SPA fallback still tries a per-route `index.html` first and its comment names a build that is gone. Harmless — the root `index.html` fallback is what serves. |
| `data/sources.json` | v2 residue: a one-time seed for the `sources` table. Nothing reads it afterwards. |
