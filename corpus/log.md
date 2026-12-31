# Change Log

Append-only. Format: `## [YYYY-MM-DD] action | summary`

---

## [2026-05-06] init | created wiki from existing docs/, .claude/ context files, and docs/todos/

## [2026-05-12] refactor | simplified pipeline: SQLite-only storage, dropped group/export/summarize/query-entities, new format REPL command (Ollama-only), generate takes post dir; removed openai/@xenova/ml-distance deps

## [2026-05-12] remove | dropped Playwright entirely; scraping now HTTP+RSS only; rendering uses @napi-rs/canvas (already in place)

## [2026-05-18] rewrite | v2 plan: deleted all src/, simplified to a single `newspapper run` command (scrape RSS → compose via Ollama → render via Satori); dropped entity extraction, REPL, second theme, OpenAI, Playwright, canvas, sharp, cheerio, compromise, inquirer, ora, handlebars; SQLite kept for article dedupe + post history; versioned output folders per same-day re-run

## [2026-05-18] docs | rewrote index, commands, architecture, data, modules, configuration, design-systems, dependencies, CLAUDE.md, README.md, and .env.example to match v2 plan; deleted design-systems/digital-broadsheet.yaml and stale docs/superpowers/

## [2026-05-18] scaffold | npm init + tsconfig (ESM, NodeNext, react-jsx) + vitest.config + stub src/cli.ts with run/sources/list/clean via cac; installed pinned deps: rss-parser, better-sqlite3, satori, @resvg/resvg-js, react, dotenv, cac (runtime) and typescript, tsx, vitest, @types/node, @types/react, @types/better-sqlite3 (dev); converted warm-industrial.yaml → .json; switched scrape from RSS-only to RSS-for-discovery + per-article body fetch with regex HTML strip; updated docs accordingly; un-gitignored fonts/

## [2026-05-18] implement | full v2 pipeline: util/{config,logger,paths}, storage/{db,articles,posts}, scrape/{rss,body,index}, compose/{ollama,prompt,parse,index}, render/{theme,fonts,satori,resvg,slides/{frame,title,body,quote,index}}, commands/{sources,list,clean}, run.ts orchestrator wired into cli.ts. Replaced Epilogue/Manrope/Newsreader (broken under opentype.js variable-font parsing) with Inter (static TTFs from rsms/inter v4.0) at weights 400/500/600/700/800/900. Sample render verified visually — title-main, body-list, quote-pullout, body-comparison, title-statement all clean. 20 tests passing (stripHtml, parsePost, 9-variant end-to-end render). Added starter data/sources.json (BBC + Guardian + Reuters); updated .gitignore to track sources.json under data/.

## [2026-05-24] cleanup | removed dead v1 prompts/ dir (format-preview.hbs, format-slides.hbs), removed unused px() from src/render/theme.ts, deduped error-handling in src/cli.ts via shared handle() wrapper

## [2026-05-24] restructure | consolidated root: design-systems/ + templates/ + fonts/ → assets/, newspaper-infra/ → infra/, soul.md → docs/soul.md. Updated path refs in src/render/{theme,fonts}.ts and docs.

## [2026-06-10] rebuild | v3: CLI → web app (Fastify API + Astro UI), Satori → Chromium, JSON template system + visual builder

## [2026-06-11] ui | design-system pass: tokenized color drift, centered content-width strategy, de-slop, responsive sidebar/stepper/table, skeletons + favicon + reduced-motion. Added DESIGN.md + PRODUCT.md + a design-tool sidecar; extracted PageHeader + Skeleton primitives. Updated design-systems.md.

## [2026-06-11] ui | Base UI integration: added @base-ui/react@1.5.0; rebuilt shared primitives (Button, Input, Select, Toggle/Switch, Modal/Dialog, Toast) on Base UI with stable token-styled APIs (Select→onValueChange, Toggle→onCheckedChange). Extracted single Sidebar.astro (consistent Lucide icons) used by all pages; added ClientRouter view transitions. Builder: template picker → highlighted left-column list, Inspector fields routed through shared components + enlarged, removed dead StyleEditor prop + repeat-source duplicate-option bug. Updated dependencies.md + design-systems.md.

## [2026-08-27] maintenance | docs/ → corpus/ as a curated wiki; repo cleanup

Migrated the flat `docs/` wiki to a `corpus/` on the current corpus convention.
The nine reference pages moved verbatim to
`corpus/wiki/` and each gained `summary:`/`updated:` frontmatter;
`docs/log.md` became `corpus/log.md` (this file); `docs/index.md` was replaced by
a generated catalog. Added the missing spine — `overview.md`, `decisions.md`,
`status.md`, `open-questions.md` — plus `corpus/CLAUDE.md`, `routing.md`, and
`lint.sh` (frontmatter, link resolution, 200-body-line cap, abandoned path roots,
`--index` catalog generation). `glossary.md` deliberately not created: no term
has been formally settled yet, and an empty glossary teaches a fresh agent
nothing.

The 13 numbered v3 swarm briefs moved from `plans/swarm/` to
`corpus/briefs/done/` with their numbers intact; `plans/swarm/reference/`,
`README.md`, and `NEEDS.md` stayed put, so the path references inside those
briefs remain accurate.

Cleanup in the same pass: deleted the project-local editor/skill config copies
(all available globally) and a design-tool sidecar file, now gitignored — the
live reference to it in `design-systems.md` was dropped.

Folded three open items out of personal memory and into
`wiki/open-questions.md`, each re-verified against the repo today: `llama3.2:1b`
is still configured and still too small for compose, `OLLAMA_API_KEY` is still
absent so the cloud path is still unexercised, and both browser/core mirror
pairs (`resolveStyleBrowser`, `ui/src/lib/types.ts`) still exist unguarded.

Root `CLAUDE.md` and `README.md` updated to point at `corpus/`.

## [2026-08-27] decision | pivot: drop the LLM, become a compiler for a human-written document

Grilling session on `decisions.md` + `open-questions.md`. The product direction
changed: Newspapper no longer calls a language model. Composition moves outside
the app; the app parses a documented text format, previews it, lets a human edit
it, and renders. Recorded as **No LLM in the product**, superseding
"Ollama is the only LLM backend" (2026-05-12). Ollama Cloud support is dropped
rather than finished.

Also settled this round:
- **The human is in the loop by design** — reverses the old "no human-in-the-loop"
  entry, which contradicted the shipped product (the pipeline is documented as
  `scrape → compose → edit → render`, and brief 32 built a full slide editor).
  The real distinction was vocabulary: *editing* vs *approval gate*, now both in
  `wiki/glossary.md`. Approval gates remain rejected.
- **The builder preview is strict, and says so** — unknown theme tokens surface
  as a visible warning. Closes a live gap: `resolveStyleBrowser` silently fell
  back to the literal while core's `resolveStyle` throws, so the builder could
  preview a template the renderer would refuse.
- **The UI keeps its own copy of the shared types** — the copy is justified
  (core ships raw `.ts`; the types fight the Astro build) and has not drifted in
  2.5 months. A guard test replaces trust.

Corrections from verifying the reconstructed rationales against the repo:
- Pinned versions: the recorded reason is **reproducible installs**, not the
  render-path sensitivity I had inferred. Entry rewritten.
- `data/newspapper.db.bak` was never a v1 backup — `user_version: 2`, zero
  articles, zero posts. Deleted, with its orphaned `-shm`/`-wal` sidecars.
- The Ollama Cloud path was unit-tested on both header branches; it was
  unexercised, not untested. Moot now.

`wiki/glossary.md` created (first terms settled). `wiki/open-questions.md`
rewritten around the pivot; the input contract's shape is now the decisive
unknown.

## [2026-08-27] decision | the Wizard pivot — a markup language and a visual editor replace the pipeline

Second half of the grilling session. The product is now a **document compiler**:
a person writes a post in **Newspapper Wizard** (`.wzd`), a JSX-flavoured markup
with `<head>` metadata and `<body>` slides, edited in a split-screen editor
(source · live preview · inspector + component palette) where visual edits are
written back through a formatter.

Settled this round, all recorded in `wiki/decisions.md` with a full spec in the
new `wiki/markup.md`:

- **Semantic components with token-only props**, no raw CSS — the format has to
  make ugly hard, since unattractive output is why the LLM went.
- **Flow layout with stacks**, never absolute positioning.
- **`TNode` becomes the compile target**, not an authoring surface: the
  interpreter, theme tokens, and Chromium renderer all survive.
- **The template system is deleted** — `TemplateDoc`, the nine template JSONs,
  the registry, and `/builder`. Its canvas/inspector machinery becomes the post
  editor. Supersedes the 2026-06-10 templates-as-JSON decision.
- **Markup is the source of truth**; `<head>` owns all post metadata and SQLite
  columns are derived from it.
- **Canonical formatter + linter**, JSX-style; author formatting is not
  preserved across visual edits.
- **Three themes** (`warm-industrial-1/-2/-3`) varying by primary color.
- **Sharp is un-banned**, for image processing only — reverses a v2-era
  constraint that existed because there were no images.
- **Output is JPEG**, not PNG.
- **Publishing is a manual state** meaning "ready to post", and runs image
  optimization.
- **Build the editor rather than adopt Puck**, borrowing its `{type, props}`
  data model with children inline in a slot prop.
- **Access is behind a single account** — reverses the no-auth assumption in
  `PRODUCT.md`.

`decisions.md` outgrew the 200-line cap mid-session and was split into
product and `decisions-engineering.md`; `wiki/markup.md` and `wiki/glossary.md`
were added; `soul.md` left the corpus to become a gitignored local skill
(`.claude/skills/newspapper-voice/`).

Not yet done: `CLAUDE.md` still carries the pre-pivot constraints (including the
now-wrong Sharp ban), `PRODUCT.md`/`DESIGN.md` are still at the repo root, and
no briefs have been written.

## [2026-08-27] todo | thirteen briefs filed for the Wizard rebuild

Briefs 51–63 written to `briefs/todo/`, in four dependency waves: strip the AI
surface and land the new schema; then the language (parser/formatter/linter),
the component library, auth and uploads; then JPEG output and the template
teardown; then the editor, the article library, themes and the page map; and
finally the documentation pass.

The catalog with its dependency graph lives in `wiki/status.md`. Two ordering
constraints are called out explicitly in the briefs themselves: 58 (retire
templates) must not start before 54 (component library) lands, or the app has
nothing that renders; and 63 (docs) runs last.

Also this pass: the language is spelled **Wizard**; every reference to a
deployment target was removed from the corpus at the owner's request, and the
routing page was rewritten to describe practices rather than name tooling.

## [2026-08-27] decision | direction round opened for the workstation redesign; anime.js locked as the motion engine

The pivot retires the app chrome along with the pipeline it described: the
four-step stepper, the wizard shell, and the builder toolbar are the signature
components of a product that no longer exists. Recorded as a product decision
(*The workstation is redesigned; the slide theme is not*) — the `warm-industrial`
tokens that paint the 1080² output are a separate system and carry over untouched.

Four replacement worlds were derived and drawn as complete editor screens, then
put to the owner: **The Specimen** (a foundry specimen sheet made operable —
leads), **The Cutting Bench** (a film editor's bench; beat the lead on both
audience identification and product clarity), **Struck Cathode** (a nixie stack
behind bronze gauze; held one axis), and **The Mechanical** (the paste-up board;
the top-ranked grounded candidate, carrying a familiarity risk). Four further
candidates were declined, each donating one discipline to the lead: the compile
dramatised as an event, a rigid repeated label block per post, integer-only
preview scaling, and selection drawn as a lit connection between source and
canvas rather than two independent highlights.

Nothing is chosen yet, so `DESIGN.md` was **not** rewritten — it carries a status
block marking it superseded in intent but accurate for what `ui/` renders today.
`PRODUCT.md` was rewritten in full: it had drifted badly, still describing the
four-step wizard, PNG output, no auth, and an LLM writing the copy. Its brand
personality section is deliberately left open pending the round.

Settled independently of the round and recorded as an engineering decision:
**`animejs` 4.5.0** (MIT, no dependencies, framework-agnostic ESM) is the motion
engine. **motion-primitives** and **smoothui** were rejected — both are
shadcn-style React kits requiring Tailwind CSS (v4 for smoothui) plus Motion, and
this UI is Astro islands + CSS Modules + Base UI with no Tailwind. They remain
pattern references. Standing rules: one authored motion moment per surface,
everything behind `prefers-reduced-motion`, and no motion inside the slide canvas.

Filed `todos/workstation-redesign.md` for the chrome rebuild, which runs against
brief 59 rather than before it.

Still not done, unchanged from the last entry: root `CLAUDE.md` carries the
pre-pivot constraints (Ollama-only, the Sharp ban, one-post-per-day), and
`PRODUCT.md`/`DESIGN.md` remain at the repo root rather than in the corpus.

## [2026-08-27] decision | The Mechanical pinned; three alternates re-rolled under a "more structure" steer

The owner picked **The Mechanical** — the paste-up board — from the first round
and asked for the other three to be reloaded with more structure. A pin beats
the roll, so it leads and is no longer up for re-decision; what remains is
confirm-or-swap.

The Mechanical came back **raised by five donations** from the declined hand,
each written into the direction rather than left as a note: findings pin to
their node on a leader line and carry the actual measurement; one universal
diagonal means "held out" on every surface; every slide renders at one fixed
scale on a shared baseline, with a registered overlay to compare two; selection
is physical promotion rather than a highlight; and one grid governs everything.
A **second surface** was drawn — the post library as a flat file of boards,
where drafts keep their tissue corner, published boards carry the stamp, and a
board that won't compile wears the same rubylith the editor uses.

Three replacements were dealt, all in the same physical-production family and
each enforcing structure through a different mechanism: **The Forme**
(letterpress lock-up — nothing floats, empty space is visible wooden furniture,
lock-up *is* publish), **The Wire Desk** (teleprinter fanfold — structure by
fixed character pitch, two ribbon colours with red reserved for errors, and the
only world that already knows what to do with the RSS side), and **Page 101**
(broadcast teletext — every glyph on one lattice, three-digit page addresses as
navigation, a fastext action bar). A hybrid was also put on the table: keep the
board, adopt the furniture rule as its layout law.

Declined this round — tensegrity column, industrial quote grammar, botanical
folio, console void, live ASCII render — with each one's discipline extracted
before it left; those are the five raises above.

One finding worth carrying whatever wins: **teletext's eight colours give five
usable text colours on black, not eight.** Blue fails contrast outright; green
and red are only safe at weight. Any state system built on that palette is a
five-slot system.

Corpus updated: `wiki/open-questions.md` now frames the question as
confirm-or-swap and carries the alternates and the raises; `wiki/status.md`
records the pin; `todos/workstation-redesign.md` lists the five layout rules
that ship with The Mechanical if it stands. `DESIGN.md` and `PRODUCT.md`'s
brand section still wait on the confirmation, by design.

## [2026-08-27] decision | The Mechanical chosen; DESIGN.md rewritten, brief 64 filed

The owner confirmed **The Mechanical** — the paste-up board — as the
workstation's visual world. The round is closed.

`DESIGN.md` was rewritten in full, derived from the approved comps rather than
from intentions: every colour, shadow and type value in it was measured off a
rendered screen. The system in one line — a 26px non-photo blue grid under
everything, the slide inside crop marks and register targets, the markup waxed
on as a galley, the inspector on a tissue overlay that hinges off the canvas.

Four things in it are load-bearing and easy to undo by accident, so each is
written as a named rule: `border-radius` is **0** throughout; the blue grid may
carry alignment and never information (**The Non-Photo Rule**); state is a
**mark** — rubylith, wax, stamp, tissue corner, hatch — with one mark per idea
and never a second treatment elsewhere (**The One Mark Rule**); and the chrome
face is **Archivo**, with **Inter confined to the rendered slide**, because that
separation is what keeps the artwork legible as a made thing.

One correction fell out of measuring the build: `#7a7a76` reads 4.0:1 on board
and therefore cannot carry text. `#6d6a62` is now the ink floor, and `#7a7a76`
is demoted to rules and ticks.

`PRODUCT.md`'s brand personality section — deliberately left open when the file
was rewritten earlier today — is filled in: *flat, marked, square*. An
anti-reference was added for the failure mode this world is most exposed to: the
board wearing a costume, where a rounded corner or a coloured status pill turns
it into a generic dashboard with production marks sprinkled on top.

`todos/workstation-redesign.md` is promoted to **brief 64**, which owns the
tokens, the shared primitives, the tray, the mark set, the two fonts, and
`animejs`. It runs *after* briefs 59 and 62 — the editor's structure is what the
world has to clothe, and styling a layout that is about to change wastes the
work. Its acceptance criteria include one that matters more than the rest: a
re-render of an existing post must be byte-identical, because
`assets/design-systems/` is out of scope and the 1080² output does not change.

The open question "which visual world does the workstation move to" is deleted
from `wiki/open-questions.md`; the remaining themes question now says explicitly
that it concerns the *slide* family, not the chrome.

## [2026-08-27] done | brief 51 — the AI surface is gone

Wave 1 of the Wizard rebuild. `core/src/compose/**`, the Ollama client, the
`/prompt` page and `data/prompt.md`, slide-level AI, and generated captions are
deleted. `Settings` is now `{ defaultTheme: string }`.

Gates verified from the controller against the integrated tree: build passes,
**142 tests pass** (down from 179 — every removed test covered deleted code, and
the two Ollama-masking tests were replaced with `defaultTheme` round-trips
rather than dropped), lint clean, `grep -ri ollama` over `core/src api/src
ui/src` returns nothing.

The executed wave order differs from the one originally filed. Dependencies
alone were not enough: several briefs collide on files the DAG does not show —
`core/src/types.ts` (51, 52), `core/src/index.ts` (51, 53, 58), `.env.example`
(55, 56), the nav/sidebar (58, 62, 64), and `ui/src/components/editor/` (56, 59).
The order is now `51 → 52‖53 → 54‖55‖56‖60 → 57‖58‖61 → 59 → 62 → 64 → 63`, and
two lanes were assigned to keep parallel waves disjoint: **55 owns
`.env.example`** and 56 reports its vars for the controller to add; **56 stays
core+api only** and 59 builds the image picker.

One deliberate deferral: `EditPanel.tsx` still calls the deleted
`POST /api/slide-ai`. It was on 51's must-NOT-touch list, and removing the calls
properly means deciding what cross-family variant switching does without an AI
remap — a design question. Brief 59 rebuilds that directory wholesale and owns
the answer.

## [2026-08-27] done | briefs 52 + 53 — the schema and the language

Wave 2, run in parallel. Gates verified from the controller against the
integrated tree: build passes, **361 tests pass** (up from 142), lint clean.

**52** landed schema v3 — `users`, markup-backed `posts` with a CHECK-constrained
`draft`/`published` status, `keywords`/`post_keywords`, `renders`, `uploads`, and
reworked `sources`/`articles`. The migration **drops every v2 `posts` and
`articles` row on purpose**: a v2 post held a composed payload with no markup to
derive it from, and v3 persists only the articles you save. `settings` survives.

**53** landed the Wizard language with no new dependency: a hand-written
recursive-descent parser, a canonical formatter, eleven lint rules, a data-shaped
component catalogue, and 170 tests. Two properties were built in for downstream
work — every AST node carries a source range verified against its own source
slice, and the catalogue is data rather than code, so brief 59's bidirectional
selection and its inspector both have something real to read.

`wiki/markup.md` was rewritten to match what shipped. The substantive change: the
page said props take "a value from a named scale or a short enum", which cannot
express `<Image src="...">`. The catalogue now separates **scale props**
(`size`/`align`/`emphasis` — still the only enums) from **content props**
(`Image.src` required, `Image.alt`, `Quote.by`, `Stat.label`). The invariant that
matters is unchanged and now asserted by a test: no prop ever carries a style
value, and there is no `style` or `class` anywhere.

## [2026-08-27] incident | npm test was destroying the developer's database

Found while integrating wave 2, and older than the rebuild. `api/src/server.test.ts`
has always set `NEWSPAPPER_DB_PATH` to a temp directory, and `defaultDbPath()` in
`core/src/storage/db.ts` never read it — it resolved from `import.meta.url`
unconditionally. So every `npm test` run opened and migrated the real
`data/newspapper.db`, while the test file's own header comment claimed "the DB is
ephemeral (in-memory via temp path)".

Harmless for as long as migrations were additive. Brief 52's v2→v3 migration drops
`posts` and `articles`, so the first test run after it landed destroyed the dev
database's contents — 1 post and 33 articles. `data/` is gitignored, so nothing
was lost from the repo, and `settings` and `sources` re-seeded correctly.

Fixed: `getDb()` resolves `NEWSPAPPER_DB_PATH` first and falls back to the repo
path only when it is unset, with a regression test asserting the override is
honoured. Recorded in `wiki/decisions-engineering.md`.

The lesson generalises past this bug: **a harness that sets an environment
variable is not evidence that anything reads it.**

## [2026-08-27] lint | the ui/lib/types guard test never existed

`wiki/decisions-engineering.md` claimed "a guard test keeps it that way rather
than trust" of the hand-maintained `ui/src/lib/types.ts` mirror of
`core/src/types.ts`. Grepping for it returns nothing. The copy held for 2.5 months
on discipline alone; brief 52 then changed `Article` and added seven interfaces,
and the mirror drifted silently. The entry is corrected, and brief 58 — which owns
that file — has to both re-sync it and write the test the corpus has been claiming
for months.

## [2026-08-27] done | wave 3 — briefs 54, 55, 56, 60 in parallel

Gates verified from the controller against the integrated tree: build passes,
**546 tests pass** (up from 361), lint clean, and every new source directory
confirmed tracked rather than gitignored.

**54** compiled the language to `TNode`. Two compile paths, deliberately: the
strict one lints and throws for the render pipeline, the forgiving one degrades
in place for the live preview, because a document is broken most of the time
while you are typing it. The compile is browser-safe, which is what makes brief
59's "no second copy of style resolution" achievable rather than aspirational.

**55** landed auth. Two questions `open-questions.md` had left open are now
answered, and both went against the brief's own suggestion for good reasons —
see `decisions-engineering.md`. It also found `/output/*` serving rendered
slides to anyone who asked, and put them behind the guard.

**56** landed uploads. The security work is in the brief's outcome note; the
transferable lesson is the `.gitignore` one. `uploads/` unanchored also matches
`core/src/uploads/`, so the entire new module would have gone invisible to git
while building and testing green — and shipped as "done" until someone cloned
the repo. Anchoring it to `/uploads/` fixes it, and the wave gate's
tracked-not-just-on-disk check is what catches this class of thing.

**60** turned `scrape()` into `searchArticles()` and stopped persisting scrape
output, which let all six of brief 52's deprecated article shims be deleted.
`/sources` is gone, folded into `/articles`.

Two controller-lane integrations, because parallel briefs could not both edit
the files: the uploads route registration into `api/src/server.ts`, and
`UPLOADS_DIR`/`UPLOADS_BASE_URL` into `.env.example`.

One deviation worth recording: brief 60's "start a post from this article" step
was withdrawn at dispatch rather than implemented. It is genuinely undecided and
the editor brief owns it; `open-questions.md` records that the API already
carries what it would need.

## [2026-08-27] done | wave 4 — briefs 57, 58, 61

Gates verified from the controller: build passes, **526 tests pass**, lint and
corpus lint clean, `grep -rw TemplateDoc` returns nothing, the render path is
JPEG-only, and the new guard test genuinely executes.

**57** moved rendering to JPEG and added the publish optimization pass. It also
closed a security gap nobody had filed: `<Image src>` was resolved to a URL for
Chromium without checking that it *was* an upload ref, so a smuggled `http://`
or `file://` would have had the render browser fetch it. `resolve-images.ts` now
drops anything that is not a valid ref, at the render boundary as well as in the
resolver. Quality 85 was chosen by looking at zoomed crops of real type, not by
comparing file sizes.

**58** retired the template system. Two deletions beyond the brief, both forced
and both right: `api/src/routes/preview.ts` had nothing left to do once the
compile became browser-safe, and `GET /api/themes` had to be extracted to its
own route first because it was never part of the registry.

The `ui/src/lib/types.ts` guard test the corpus had claimed for months now
exists, built on the TypeScript compiler API so it diffs exported *shapes*
rather than text. Building it turned up a second silent failure: `ui/**/*.test.ts`
was not in `vitest.config.ts`'s include list, so the test would have existed and
never run. Same family as the `.gitignore` incident — green because nothing
executed.

**61** shipped the two sibling palettes and enlarged the type ramp for the 1080²
canvas, with contrast measured rather than asserted. It correctly refused two
items and they are now brief 65.

## [2026-08-27] todo | brief 65 filed — the theme family is not finished

Two things brief 61 could not reach from inside `assets/design-systems/**`.

**The `size` prop is currently a lie for `Heading` and `Stat`.**
`WZD_TYPOGRAPHY_SCALES` maps component + size to a *token name*, and it maps
`Heading` `lg` and `xl` to the same `display` token. So a person writes
`size="xl"`, the linter accepts it, and the slide does not change — no theme ramp
can fix that. The controller routed brief 54's finding to 61 on the assumption it
was a theme gap; it is half a theme gap and half a code one.

**The rename never happened**, so the repo ships four themes where
`decisions.md` says three. `warm-industrial` → `warm-industrial-1` touches ~15
hardcoded call sites, the `posts.theme` column default, and existing rows — a
data migration, which a junior-scoped brief was right to refuse rather than
improvise.

Brief 65 also picks up the every-theme `missingThemeTokens` acceptance test that
61 verified by script but could not commit, since it belongs in `core/src/**`.
It runs in wave 5 beside the editor; their file sets are disjoint.

## [2026-08-27] resume | paused mid-wave-5; resume point written

Paused at the user's request. Nine of fifteen briefs are done on
`wizard-rebuild` at `fd96b9f`, whose gates were re-run in the same turn this was
written: build passes, 526/526 tests, lint clean, corpus lint clean.

Briefs 59 and 65 were **in flight** when the pause came, which is the one state
the wave gate is designed to avoid. Brief 59 had already deleted the pre-pivot
editor without landing its replacement, so the working tree did not build, and
neither agent had produced a Handoff report — without those there is no record
of what either intended.

Rather than leave that for a fresh session, both agents were stopped, the partial
diff was committed to a dead-end branch `wave5-partial-abandoned` (`11d78f8`, 30
files, +688 −1891) so nothing is destroyed, and `wizard-rebuild` was returned to
`fd96b9f`. **59 and 65 get re-dispatched from their briefs, not resumed.**

The resume document was `resume-2026-08-27.md` (deleted 2026-08-31), linked
from `index.md` and `wiki/status.md`. It carries the wave plan and why it differs
from the filed one, the file-ownership collisions and the two lanes assigned
around them, the ruling ledger, the two live defects (both filed as brief 65),
and the three "green because nothing ran" incidents this run turned up.

## [2026-08-31] done | wave 5 — briefs 59 and 65, after the pause

Re-dispatched from a clean tree rather than resumed; the abandoned partial work
from before the pause was not salvaged. Gates verified from the controller:
build passes, **619 tests pass** (up from 526), lint and corpus lint clean.

**59** landed the editor. The preview needed no server route — it runs in the
browser off the same compile the renderer uses, via a new `"./wizard"`
browser-safe subpath. The guarantee is mechanical rather than promised: a test
asserts the preview's tree equals core's `compile()` output across every sample
fixture, so the two cannot drift apart silently. Selection is a **path**, not an
offset, because a reformat moves every offset. `api/src/routes/posts.ts` was
rewritten from the dead v2 payload contract to schema v3 — it had been calling a
stub that throws.

**65** fixed the `size="xl"` no-op at both ends and landed schema v4 for the
theme rename. The migration rebuilds `posts` to change its column default, which
meant discovering that with foreign keys on, `DROP TABLE posts` cascades and
takes `post_keywords` and `renders` with it. That was probed against a real
SQLite file before the migration was written, and FKs are dropped and restored
in a `finally`.

The type ramp was extended **upward rather than re-centred**, so `md` — the
default every existing post uses — is unchanged. A re-centred ramp would have
silently reflowed every slide already written.

## [2026-08-31] decision | use-gesture handles pointer interaction

Adopted mid-flight at the owner's request while brief 59 was running, which
replaced a half-built HTML5 drag-and-drop before it spread. `@use-gesture/react`
10.3.1, MIT, one dependency.

It passes the test motion-primitives and smoothui failed, for the same reason
those were rejected: it ships no styles, no components and no rendering
opinions, so it brings no second styling system. A library that only reads input
is cheaper than a component kit. It does not overlap anime.js — one turns
pointer events into deltas, the other turns values into motion over time.

Recorded in `wiki/decisions-engineering.md`. The constraint it does not relax:
drops are still slots between existing children, never free positions.

## [2026-08-31] todo | brief 66 — the rendered slide is in the wrong typeface

Found by brief 59 while verifying end to end. **Every rendered JPEG comes out in
a serif fallback while the preview of the same document shows Inter.** The
tokens are right, the font serves 200 with its full bytes, and the preview is
correct — so the compile, the tokens and the static serving are all fine.
Headless Chromium is screenshotting before the injected `@font-face` resolves.

This is a shipping-quality defect rather than a polish item: the product is one
square image and it is currently being published in the wrong face. Brief 59
could not fix it — `core/src/render/**` was outside its ownership.

## [2026-08-31] incident | the UI workspace was never typechecked

Brief 59 left a dangling import in `ui/src/components/wizard/Wizard.tsx` and
reported it rather than fixing someone else's file. Chasing it down showed the
import was not the interesting part — **no gate in this repo would have caught
it.**

`core` and `api` build with `tsc --noEmit`. `ui` built with `astro build` alone,
which bundles from page entry points and tree-shakes; nothing imports `Wizard`,
so the file was never reached. Running `tsc -p ui` by hand caught nothing either,
because `ui/tsconfig.json` set the deprecated `baseUrl` and that config-level
error aborted the run before a single file was checked.

Fixed the tsconfig (dropped `baseUrl`, added `types: ["node"]` so the eight UI
test files importing `node:fs`/`node:url` resolve), which took the error count
from 9 to 1 — the remaining one being the dangling import itself. Added a
`typecheck` script to `ui`. **Brief 62 deletes the wizard directory and wires
`typecheck` into the root build chain**, since wiring it before that deletion
would put the build red.

Third instance of the same failure this run, after the `.gitignore` pattern that
would have hidden a whole module and the vitest `include` that would have kept
the new guard test from ever executing. The pattern is worth naming: **green
because nothing ran.** A passing command is not evidence of coverage, and the
cheap check is to ask what the tool actually reached.

## [2026-08-31] brief | 62 lands: the page map, the posts API, and `/api/renders`

Wave 6 done. The four-step wizard is gone from the UI entirely — `wizard/`,
`history/` and `export/` deleted, `/history` left as a redirect to `/posts` for
one release. The page map is now `/` · `/posts` · `/articles` · `/settings` ·
`/login`. Posts gained create, a status flip, and list filters; `GET
/api/renders` is new so `/posts` can draw a thumbnail per row in one request
rather than N.

Two things worth keeping. **An unknown theme is now rejected at save time** on
both `PUT /api/settings` and the post write paths — it used to be stored
happily and then thrown on by `loadTheme` at the next render, so a bad save
surfaced two steps later, on a different screen, as a render error. And
`/api/renders` **reads the run directory rather than reconstructing filenames
from `slideCount`**, because a pre-brief-57 run holds `1.png` and a cleaned-out
run holds nothing: the library has to show what is on disk, not what the row
claims.

Gate: build, **630 tests**, lint, `tsc -p ui` at 0 errors, corpus lint.

## [2026-08-31] corpus | api.md rewritten from the routers; the deferred pages caught up

`api.md`'s Posts section had been describing the dead v2 `{ payload }` contract,
and Renders, Publish and the JPEG output path were undocumented. Rewritten by
reading `api/src/routes/*.ts`, not from memory — which is what brief 62's
acceptance asked for and is the only way this page stays true.

Also folded in the two updates brief 59 deferred: `modules.md` now documents the
`@newspapper/core/wizard` subpath (and why there are two compile paths), and
`dependencies.md` carries `@use-gesture/react@10.3.1` with the reason it
replaced HTML5 drag-and-drop. `dependencies.md`'s UI rows still named the
wizard, builder, history and prompt islands, all of which have been deleted.

A note on provenance: the implementing agent's handoff was lost with the
session's task registry, so brief 62's outcome note is reconstructed by the
controller from the diff and the routers. The note says so at the top.

## [2026-08-31] brief | 66 fixes the render typeface — the cause was CORS, not a race

Every rendered JPEG was coming out in a serif fallback while the preview of the
same document showed Inter. The brief guessed a timing race — Chromium
screenshotting before `@font-face` resolved — and that guess was wrong.

`page.setContent` leaves the render document on an **opaque origin**, so the
font fetch goes out with `Origin: null`. Font fetches are always CORS-mode, the
API's allowlist is the two UI origins, and so the bytes arrived complete (200,
407 kB) with no `Access-Control-Allow-Origin` and Chromium threw them away.
That is why the font looked served and the bug looked like a render bug. The
tell nobody had looked at: `FontFace.status === 'error'`, with
`document.fonts.status` *already* `'loaded'` — an errored face is a settled
face, so `fonts.ready` resolves immediately and waiting on it changes nothing.
Measured: byte-identical output with and without the wait.

The fix serves the fonts from disk via route interception. `data:` URIs were
rejected — six weights injected per slide, ~547 kB each as base64, ~3.3 MB for
a document that uses two or three faces. Cost of the fix: +26 ms per slide.

Worth generalising: **an assumption inherited from the bug report is still an
assumption.** The brief stated the hypothesis as near-settled and it survived
into the dispatch prompt unchallenged. What broke it was insisting on a failing
test first — reproducing the defect surfaced the console CORS error that no
amount of reasoning about the render lifecycle would have produced.

## [2026-08-31] corpus | decisions split; the wizard module surface moves to markup.md

Two pages hit the 200-line cap in one session, which is the signal to split
rather than to shave prose.

`decisions-engineering.md` gave up its four security entries — lockout, password
rotation, and what is guarded versus deliberately public — to a new
`decisions-security.md`. They cohere on their own and share one premise worth
stating at the top of that page: the app runs on loopback for one person, and
that assumption is the first thing to revisit if it is ever exposed.

`modules.md` handed the wizard module surface to `markup.md`, which already
documents the language it serves, and kept a pointer. Someone asking what
`@newspapper/core/wizard` exports and someone asking what `.wzd` is were being
sent to two different pages.

Also filed **brief 67** from a brief-66 finding: the slide's typography tokens
carry a bare `"fontFamily": "Inter"`, emitted inline where it outranks the
interpreter's body stack — so a font failure lands on serif rather than the
intended sans. Latent, but it is why brief 66's defect looked like a render bug.

## [2026-08-31] brief | 64 lands: the chrome is The Mechanical

The app no longer wears v3's design system. `global.css` replaced wholesale,
every shared primitive rebuilt square, `Badge`/`Stepper`/`Spinner` deleted, and
the sidebar rebuilt as the tray. Verified: zero `--radius*` tokens and zero
non-zero `border-radius` in `ui/`; Inter appears only inside `.canvas`; `core/`,
`api/` and `assets/` are byte-identical, so the 1080² output is unchanged.

The part worth keeping is that **five values from the approved comps did not
survive contrast measurement**, and were corrected in the build rather than
shipped. Chiefly: rubylith `#e8452e` cannot carry a word — 3.81:1 on board,
and the comps' own stamp ink was 3.09:1. A darker `--rubylith-ink #c0331f`
(5.43:1) is now the only rubylith that may be a letter, with the film kept for
washes and borders where the 3:1 non-text floor applies. The comps also claimed
`graphite-tint` was 4.0:1; it measures 4.16:1. **An approved comp is a design
decision, not a measurement**, and the difference only shows up if someone
measures.

`prefers-reduced-motion` could not be emulated in the browser session, so it is
guarded by a test that stubs `matchMedia` and asserts the reduced path calls
`utils.set` with the **end** state and never calls `animate`. Stated plainly in
the outcome note: the 26px grid was measured at 1280px only; the ≤768px branch
is written in grid multiples but unmeasured.

## [2026-08-31] finding | `npm run fmt` rewrote 106 files — a fifth "green because nothing ran"

Found by running it on a working tree during brief 64's gate, expecting a no-op.

There is **no Prettier config anywhere in the repo** — no `.prettierrc`, no
`prettier` key. So the documented `npm run fmt` formats with Prettier's
defaults, which means double quotes, against a codebase written entirely in
single quotes. It also exits 2, because its glob names `.astro` files and no
`prettier-plugin-astro` is installed. And `npm run lint` covers only `core/src`
and `api/src` — the `ui` workspace, now the largest surface in the repo, is
never linted at all.

The blast radius was instructive. Reverting `core/` and `api/` was clean, but
`ui/` held brief 64's uncommitted work, so the noise could not simply be checked
out. Recovery used Prettier as an oracle: for each changed file, format the
committed version and compare to the working one — equal means the only change
was mine, so revert it. That cleanly separated 31 noise files from 23 real ones.

It also surfaced a booby trap: `ui/src/lib/types.test.ts` compares the **source
text** of each mirrored declaration against `core/src/types.ts`, so it is
formatting-sensitive and fails the moment one side is reformatted and the other
is not. That is how the whole thing was noticed. Filed as **brief 68**, with the
question of whether that test should compare shape rather than text.

Filed **brief 69** for two loose ends brief 64 correctly declined to fix: the
orphaned 616-line `SourcesIsland` (no `/sources` page since brief 60; it is a
tab of `/articles` now), and `kitchen-sink.astro`, which is unlinked but ships
to `dist/` as a public route.

## [2026-08-31] corpus | chrome.md split from design-systems.md

`design-systems.md` sat at 199 body lines against a 200 cap and described two
systems that share nothing on purpose. The Mechanical moved to its own
`chrome.md`; `design-systems.md` keeps the slide themes and the compile target,
with a pointer across. Third page split this session, after
`decisions-security.md` and the wizard surface moving to `markup.md`.

## [2026-08-31] brief | 67 + 69: the font fallback stack, and two loose ends in `ui/`

**67** put the slide's fallback in the interpreter rather than the theme tokens.
The deciding argument: the criterion is "correct for any theme on disk,
including one added later", and that is a property of the emitter, not of the
files — in the token it would depend on every future theme author remembering,
and the guard could only report the omission after the fact. The objection that
a token should be the literal CSS value does not survive contact with
`resolveStyle`, which already kebab-cases keys, dereferences `$color.primary`,
and appends `px`. Themes opt out by authoring their own generic.

The 1080² output was proved unchanged rather than argued: 48 slides hashed
before and after, **0 differing — with 48 of 48 HTML documents differing.** The
second number is what makes the first mean anything.

**69** moved `SourcesIsland` into `articles/` as `SourcesPanel` with a real CSS
module, and gated the kitchen sink to dev instead of shipping or deleting it.
The gating reason is the good one: it is the only page that renders with **no
session at all**, because it calls no API and so never triggers the 401 redirect
— measured, not assumed. Fine on loopback, but that is an argument with a known
expiry date. The move also turned up a nested `ToastProvider` mounting a second
viewport inside the first (invisible, since both sat at the same position) and
90 lines of dead code nothing rendered.

Equivalence was measured, not eyeballed: 10,051 computed properties across 19
elements, zero differences, plus a byte-identical kitchen sink.

One regression from brief 64 was caught by that measurement and fixed inline:
`.tab:hover` at (0,1,1) out-ranked `.tabActive` at (0,1,0), so hovering the
active tab painted graphite on graphite — 1:1, the label gone.

## [2026-08-31] finding | a guard that rests on a quoting convention — the sixth of the kind

Brief 67's first cut emitted `'Inter',sans-serif` — quoted, to match the body
rule — and brief 66's typeface guard failed.

The cause is worth the entry. `fonts.test.ts` builds its no-Inter control with
`html.replace(/'Inter'/g, …)`, which works **only because the inline styles are
unquoted**: the rename hits the `@font-face` rule alone and leaves the text
asking for a family nothing defines. Quote the inline family and the rename
takes it too, so the text asks for the renamed face, the `@font-face` still
loads it from the real TTF via brief 66's disk route, and control and subject
become the same document. The test's own comment claims it renames the family
everywhere; it does not, and it works *because* it does not.

It failed closed, which was luck. A guard whose control can silently collapse
into its subject is the same shape as every **green because nothing ran** entry
above — six now. The lesson is narrower than "test your tests": **a control
should be structurally incapable of the thing it controls for**, not incapable
by side effect of a regex. Filed as brief 71, with the unescaped `styleToString`
interpolation brief 67 also found.

For now `withFallbackFamily` passes authored families through verbatim and
appends only the tail, and the reason is in its doc comment — where the next
person reaching for quoting will find it before the test does.

## [2026-08-31] decision | Astro is being replaced by Vite + React (brief 70)

Requested by the owner. The assessment that justified filing it: all 360 lines
of `.astro` are shell, five of six pages are 8-line files mounting one island,
**every island is `client:load`** so there is no partial hydration to lose, and
the app is entirely behind auth with no SEO surface. Astro's reasons to exist
are all unused here.

The two genuinely Astro-shaped things — `ClientRouter` and the tray's
`transition:persist` — exist to keep the sidebar mounted across navigation, and
in an SPA the tray simply never unmounts. They disappear rather than needing
replacements. `api/src/server.ts` already falls back to `index.html` for non-API
GETs, so deep links are already served.

Ordered after **68** so the migration's new code is the first `ui/` code this
repo has ever actually linted, and before **63**, since documenting Astro
immediately before removing it would waste the pass.

## [2026-08-31] finding | `npm run lint` had never linted anything — the seventh, and the worst

Brief 68 was filed to fix three things in `package.json`. It found a fourth in
`eslint.config.js`: the file registered the TypeScript parser and plugin, then
set `no-unused-vars`, `@typescript-eslint/no-unused-vars` and `no-undef` all to
`'off'` and imported no recommended config. **Zero rules were enabled.**
`npm run lint` has reported green for this project's entire history while
checking nothing.

Verified rather than accepted: a file containing a plain unused variable draws
**exit 0 and no output** from the old config, and an error from the new one.

This is the seventh *green because nothing ran*, and it differs from the other
six in kind. Those were tools pointed at the wrong place — a DB path nothing
read, a `.gitignore` pattern, a vitest `include`, a workspace that was bundled
but not typechecked, a `fmt` with no config, a test control that collapsed into
its subject. This one was **configured to do nothing**, which no amount of
pointing it correctly would have fixed.

There was a tell, and it had been sitting in the tree: `SourcePane.tsx:114`
carries an `eslint-disable-next-line react-hooks/exhaustive-deps` for a rule
that did not exist. **A disable comment is evidence that someone expected a rule
to run.** Worth grepping for suppressions of rules a config does not define —
it is a cheap check and it would have caught this.

Only 16 findings appeared once the rules were real, all resolved. Ten React
Compiler findings are suppressed at config level pending brief 72, because every
fix restructures an effect and brief 68 was tooling-only.

## [2026-08-31] brief | 68 + 71: the tooling actually runs, and the guard actually guards

**68** landed `{ singleQuote: true, printWidth: 100 }`, **derived by measuring**
— a search over 12 Prettier options against all 158 committed files, scored by
files already clean. Prettier's defaults, which `npm run fmt` had been using,
scored **1 of 158**. The chosen config scores 88 and sits at the minimum of the
changed-line curve. Picking a house style by preference would have made the diff
a matter of taste; measuring made it a matter of fit.

`npm run build` now runs `fmt:check` first, with the cost stated honestly: an
agent running `build` for type feedback mid-refactor hits a formatting failure
before any type error. Accepted, because a formatter nobody runs is how 106
files drifted.

`.astro` was dropped from the `fmt` glob rather than plugged, since brief 70
deletes every `.astro` file. That requirement — and carrying `fmt:check` forward
through the build-script rewrite — is now written into brief 70, because a
migration that quietly drops either would undo this within days.

**71** rebuilt the typeface guard's control so it is structurally incapable of
loading Inter, and checks that on the *product*: `assertCannotLoadInter` throws
unless the finished document contains no `@font-face` and no occurrence of
`inter` in any case. The agent then demonstrated the guard failing by neutering
the disk route, and ran the quoting experiment — which caught a real defect in
its own first cut, where a delete-based regex ate the inline declaration under a
quoted family. **The pixel guard still passed; only the structural test caught
it.** The same failure one level up, which is exactly why the experiment was
worth doing rather than asserting.

## [2026-08-31] corpus | decisions-tooling.md split out; third split this session

`decisions-engineering.md` hit the 200-line cap for the second time today. The
seam that had formed was between **runtime and library** calls and calls about
**the repo itself** — workspaces and ESM, exact pinning, the enforced formatter,
typechecking the UI. Those four moved to `decisions-tooling.md`, whose preamble
notes that three of them exist because a tool was reporting success while
reaching nothing.

Third split this session, after `decisions-security.md` and `chrome.md`. The
pattern is worth naming: pages hit the cap when a *second subject* has grown
inside them, and shaving prose to fit is how the second subject stays hidden.

## [2026-08-31] finding | the api's upload test had an undeclared dependency — the eighth

`api/src/routes/uploads.test.ts` imports `sharp`. `api/package.json` declared
none. It had been resolving against the hoisted copy **Astro pulled in as an
optional dependency** — so the moment brief 70 removed Astro, the file failed at
import and contributed **zero** tests instead of fourteen.

Two facts, and the second is worse than the first. The api test had an
undeclared dependency; and because it resolved to Astro's copy, it had been
testing image handling against **sharp 0.34.5 while production ran 0.35.4**.
Nothing announced either. Fixed by declaring `"sharp": "0.35.4"` in
`api/package.json` devDependencies, matching `core`.

The general shape: **a dependency that resolves only by hoisting is a test that
passes by coincidence.** Removing an unrelated package is enough to break it,
and the version it silently binds to is whatever the accident supplied.

Also note the failure was *loud* — an import error, not a silent skip — but the
signal still nearly got lost, because it surfaced inside a wave where two agents
were editing concurrently and each reasonably attributed it to the other. It was
resolved by checking `git show HEAD:package-lock.json` rather than by argument.

## [2026-08-31] brief | 70 + 72: Astro is gone, and the hook rules are real

**70** replaced Astro with a Vite + React SPA. The whole `.astro` surface was
360 lines, five of six pages were 8-line shells, and every island was
`client:load` — so nothing Astro offered was in use. Routing is ~95 hand-rolled
lines over `useSyncExternalStore`; React Router and wouter were rejected because
several components already navigate with `window.location.assign` and the editor
writes `?post=` with its own `replaceState`, and a router that owns history
argues with all of that.

The moment worth keeping: the first cut had each page render its own `<App>`,
and **a DOM probe caught the tray remounting on every navigation** — exactly what
`transition:persist` had prevented, silently reintroduced by the migration whose
premise was that it had become unnecessary. The premise was right and the
implementation was not, and only measuring the difference showed it.

**72** turned `set-state-in-effect` and `refs` back on and judged all ten sites:
five fixed, five suppressed at the call site with reasons. The right split — a
blanket rewrite would have been worse than the config blanket it replaced.

It also produced a caveat now recorded next to the rules: **the React Compiler
bails out silently on some components**, proved by planting a blatant violation
that drew no finding while sites in a sibling component in the same file were
still reported. A clean lint run means "nothing found", not "nothing there".

## [2026-08-31] corpus | CLAUDE.md's constraints were describing a product that no longer exists

Found while chasing the `sharp` question. `CLAUDE.md` still said **"Do NOT add
Sharp"** — a rule `decisions.md` had explicitly reversed on 2026-08-27, and which
`core/package.json` had been violating ever since, correctly. It also still
described Ollama as the LLM, the four-step wizard, one theme, PNG output, and
`/builder`.

This matters more than an ordinary stale doc: `CLAUDE.md` is the first file every
session reads, and the controller had been copying that dead Sharp rule into
dispatch prompts all day. Constraints sections rot in the most dangerous
direction — a wrong *prohibition* is obeyed silently and leaves no trace.

Rewritten: no LLM at all, Sharp allowed for images, exact pinning, ESM, and the
enforced `fmt:check`/lint wiring. The Tests section now points at this log's
"green because nothing ran" entries by name, since eight of them is no longer a
curiosity. The remaining stale half — the pipeline diagram, the data table, the
Architecture section — is brief 63's, which runs next.

Also moved the Vite/Astro decision from `decisions.md` to
`decisions-engineering.md`: it is an engineering call, not a product-shaping one,
and `decisions.md` was over the cap with it.

## [2026-08-31] brief | 63 closes the rebuild: the docs describe the shipped product

The last brief of the v4 rebuild. It found that several wiki pages did not merely
lag the code but **asserted things the code contradicts** — `compose` as a core
export and `POST /api/compose` in the pipeline (neither exists), schema v4 with a
migration table stopping at v3, `npm run build` as "typecheck + astro build". In
every case the agent believed the source and rewrote the prose.

The sharpest find: **`loadConfig()` is exported from the core barrel and called
nowhere**, so seven documented environment variables are settable and inert.
`THEME` is live only because `settings.ts` reads it separately. Anyone setting
`OUTPUT_DIR` and expecting a change would have debugged nothing for an hour.
Filed as brief 73 with three siblings — an `infra/docker-compose.yml` defining
only an Ollama service for a product with no LLM, a root `tsconfig.json` pointing
at an untracked `src/`, and an `api` `start` script naming a `dist/` its build
never emits.

`DESIGN.md` split into `design.md` and `design-components.md` with **continuous
section numbering**, because nine source files cite "DESIGN.md §N" in comments.
Renumbering to make each page start at §1 would have silently broken every one.

And it went one directory further than asked: `corpus/CLAUDE.md`'s own
constraints paragraph still said "Ollama only, no Sharp, one post per day" — the
exact harm brief 63 existed to remove, sitting in the file that governs how the
corpus itself is maintained.

## [2026-08-31] corpus | the eight incidents get their own page

`green-because-nothing-ran.md` collects every instance found during the rebuild,
each with what the tool actually reached, how it was caught, and the cheap check
that would have caught it sooner. Linked from `CLAUDE.md`, `README.md`,
`index.md`, `routing.md`, `overview.md`, `status.md`, `commands.md` and
`configuration.md`.

The reason it is a page and not a log thread: `log.md` is append-only history,
and history is where a lesson goes to be forgotten. Someone about to trust a
green command needs to find this in one hop from the entry point, not by reading
a year of entries. The retrieval budget is `index.md` plus two or three pages —
if a lesson cannot be reached inside it, it does not exist.

Worth stating once, plainly, since it is the through-line of this whole rebuild:
**most of the real defects were not in the code. They were in the things that
were supposed to be checking it.** A test harness setting a variable nothing
read; a `.gitignore` pattern that would have hidden a module; a vitest `include`
omitting a workspace; a workspace bundled but never typechecked; a formatter with
no config; a test control that collapsed into its subject; a linter with zero
rules enabled; a test importing a package it never declared. Every one reported
success.

## [2026-08-31] corpus | Sharp stops being a rule; the abandoned wave-5 branch is gone

`CLAUDE.md` framed Sharp as a permission granted against a lifted ban. That was
accurate history and the wrong shape for a constraints list: Sharp is an
ordinary dependency doing an ordinary job, and a rule about it invites the next
reader to treat it as contested. The two "X is allowed" lines collapse into one
statement of what must not be added; Playwright and Sharp are named as what they
are. The reversal itself is still recorded where reasoning belongs, in
[decisions.md](wiki/decisions.md#sharp-is-allowed-for-images-only) and
[dependencies.md](wiki/dependencies.md).

Worth keeping the general form: **a constraints list should say what is
forbidden, not narrate what was once forbidden and no longer is.** The dead
prohibition in that file was copied into five dispatch prompts before anyone
noticed, and a permission phrased as an exception is the same hazard one step
weaker.

Also deleted the `wave5-partial-abandoned` branch (`11d78f8`), kept since
2026-08-27 as a safety copy of the mid-flight work stopped when briefs 59 and 65
were interrupted. Both were re-dispatched from scratch and landed in `f315e01`,
so the branch held nothing that is not superseded. It was never pushed.

## [2026-08-31] maintenance | one CLAUDE.md, and the dead directories are gone

`corpus/CLAUDE.md` merged into the repo-root `CLAUDE.md` under its Corpus
section, and deleted. The two files had drifted into disagreeing — the corpus
one still carried "Ollama only, no Sharp, one post per day" weeks after the root
one was corrected, which is the specific hazard of a rule living in two places:
fixing the copy you are looking at feels like fixing the rule. The merged
section carries what the corpus file uniquely held — the layout, the full
retrieval budget, the page rules, the source-of-truth ordering when code and
wiki disagree, and the workflow table — deduped against what the root already
said. Root `CLAUDE.md` is 181 lines.

Deleted, all verified unreferenced by anything live first:

- `corpus/resume-2026-08-27.md` — the pause it documented was resolved on
  2026-08-31 and its own banner said so.
- `plans/` — v2/v3 build plans plus a `reference/` tree of nine slide-variant
  HTML specs and the old render TSX. The wiki called it "deliberate reference
  material", but it referenced the template system deleted in brief 58; it was
  reference for a thing that no longer exists.
- `infra/` — a single `docker-compose.yml` defining only an Ollama service.
- Root `tsconfig.json` — extended by no workspace, named by no script, and
  pointing at a root `src/` that turned out to contain **zero files**, only
  empty directories. That is why git never reported it: git does not track empty
  directories, so a v2 skeleton had been sitting in the working tree, invisible
  to `git status`, for months.

`corpus/lint.sh`'s `ABANDONED_ROOTS` gained `plans/`, `infra/` and
`corpus/CLAUDE.md`, which is what made this safe: it named all ten stale
references across six wiki pages and one brief immediately, instead of leaving
them to be found later by a reader following a dead path. The check exempts
`log.md` and `briefs/done/`, so history keeps its old paths and only live pages
were rewritten.

Brief 73 was revised rather than closed — two of its four items (the compose
file, the root tsconfig) were plain file deletions and are done; the two needing
judgement remain, `loadConfig` and the `api` `start` script.

Worth stating: **the cleanup was cheap because the linter already knew what
"retired" meant.** A stale-path check that you feed when you delete a directory
turns "did I miss a reference" from a grep-and-hope into a list.

## [2026-08-31] brief | 73 closes the backlog — and the brief was wrong about its own premise

The last open brief. It said `core/src/util/config.ts` was dead: `loadConfig()`
exported from the barrel and called nowhere, seven environment variables
settable and inert. All true, and the obvious action — delete the file — would
have been a serious regression.

**Line 1 of that file is `import 'dotenv/config'`, the only dotenv call site in
the repo.** The barrel imports the module, `api` imports the barrel, and that
chain is the entire mechanism by which `.env` reaches `process.env`. Deleting it
would have taken `SESSION_SECRET`, `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `PORT`,
`NEWSPAPPER_DB_PATH`, `UPLOADS_DIR`, `UPLOADS_BASE_URL` and `THEME` with it —
with no throw and no log. The app would simply have booted on defaults, in
production, with a default session secret.

That is **instance nine**, and it would have been built by hand inside the brief
filed to prevent the other eight. It was avoided by measuring instead of
reasoning: with a probe variable in `.env`, a script whose only statement was
`import '@newspapper/core'` printed it; the same script without that import
printed `undefined`.

The lesson is the inverse of the previous eight, and worth stating as its own
rule: those were **things that looked wired up and were not**. This was a thing
that **looked dead and was load-bearing**. Both are the same underlying error —
inferring behaviour from the shape of the code instead of observing it. A module
that exports nothing is the hardest possible case, because every tool that could
have warned you is looking for references, and a side effect has none.

So the side effect is kept and promoted to the barrel's first statement, both
sites carry comments saying they are load-bearing *because* they look removable,
and `config.test.ts` guards both halves. The controller mutation-checked it:
delete the barrel import and the test fails.

`api`'s `start` script was deleted rather than fixed, on evidence — the agent
compiled `api` and ran the result, which dies with `ERR_MODULE_NOT_FOUND`
reaching into `core`, whose `exports` map points at raw TypeScript. Making it
work means compiling `core` and re-pointing its exports, which breaks `ui`'s
Vite build against the source subpaths.

**`corpus/briefs/todo/` is now empty.** Every brief filed for the v4 rebuild and
everything it turned up is in `done/` with an outcome note.

## [2026-09-01] decision | a saved article is a reference, not a pipeline input

Settled in a grilling session. The article library holds source material you
write **from**; nothing derives a post from one, and nothing will. Copy and
paste is the connection, and that is the answer rather than a gap.

Rejected: `POST /api/articles/:id/start-post`. It is genuinely cheap — the API
already holds `title` and `url`, and the route would be additive — **which is
exactly why it kept coming back.** It was in scope in brief 60 and withdrawn at
dispatch, then handed to brief 59, which also did not build it. Twice specced,
twice dropped, never once for a written reason. An idea that cheap and that
recurrent will be re-proposed indefinitely until someone records why not.

The why: seeding a document from an article makes the article an *input to a
pipeline*, and the pivot's whole point is that there is no pipeline. A post is
written, not derived. The mechanism would be a template rather than a model, but
the shape is the same shape v4 removed — and shapes are what come back.

Also added an `Article` glossary entry, which had none despite `Post` already
listing "article" under `_Avoid_`. The term now carries its boundary:
a reference, never an input.

## [2026-09-01] decision | two design-spec gaps briefed, two dropped

`design-components.md §9` listed four things the chrome does not carry. Split:
the scale-chip row and `/posts` as a grid of boards became **brief 74**; the
thumbnail strip and the wax half of the compile animation were **dropped**.

The shared reason for dropping both: each requires inventing a structure to
serve a decoration. There is no thumbnail strip in the editor to style, and "the
changed lines take the wax briefly" needs the editor to retain a line diff
purely so something can flash. §9 now records them as decisions rather than
listing them as unfinished, because a permanent to-do list of things nobody
intends to build is indistinguishable from neglect.

`open-questions.md` is now empty, with a note that an empty page is the goal
state rather than a gap.

## [2026-09-01] maintenance | a promoted todo is deleted when its brief lands

`corpus/todos/workstation-redesign.md` had been sitting at `status: promoted`
since brief 64 shipped. The convention had states `open` → `promoted` and then
nothing, so a finished todo stayed in a terminal-but-unnamed state that reads as
live work to anyone triaging the directory.

The workflow table's "Finish a brief" row now ends: delete the source todo. The
brief plus its outcome note *is* the provenance — keeping both means two places
to read and one to forget.

Also split `decisions-authoring.md` out of `decisions.md`, which hit the 200-line
cap again. The seam that had formed was **how a post is written** — the `.wzd`
document, semantic token-only components, flow layout, markup as source of
truth, format-and-lint-like-JSX, the editor's data model — against product
shape. Fourth split; the trigger each time has been a second subject growing
inside a page, not prose bloat.

## [2026-09-01] brief | 74 finishes the chrome — one chip row, and /posts becomes a grid

Brief 74's two items are built, and §9 of `design-components.md` now records
what remains rather than what was pending.

**The chip row is a primitive.** `ui/src/components/ui/ChipRow.tsx` — the
scale-chip row §5 has always specified. It was open-coded in two places
(`/posts`'s keyword filter, `/articles`'s panel switch) with near-identical
declarations differing only in horizontal padding; both now import it, and the
inspector's `size`/`align`/`emphasis` render through it instead of `Select`.
Extracting was the call because the alternative — a third copy in the
inspector — was the one the brief named as indefensible. The old CSS was
transcribed out of `git show HEAD:` and rendered as a control beside the new
control in a live browser: 0 differences across 20–25 computed properties per
chip, plus rects, gutters and the row's bottom margin.

The narrow editor's pane switcher was *called* a chip row in a comment but is
built from `Button`s, and converting it would have both changed appearance and
reached brief 59's three-pane layout. It stayed as it is; the comment is the
only thing that was ever a chip there.

**No rubylith chip.** §5 gives a masking value a chip that inverts to rubylith.
No scale in the catalogue has such a value, so the variant is not built — an
unused variant is one nobody has looked at.

**`/posts` is a grid of boards**, `auto-fill` at a 13-unit minimum with a
one-unit gutter: three across the 1092px column, two around 900, one below
~700, and `min(…, 100%)` so a 320px viewport does not overflow.

**The breakpoint gap brief 64 left open is now half closed.** 64 measured the
grid at 1280px only. `/posts` was measured at 1280 in the real viewport and at
1024/900/768/600/390/320 in same-origin iframes: column count, gutter, equal
board heights, chip-row overflow and document overflow all hold, and the
thumbnail keeps its one fixed scale throughout. What that measurement *found*
is a defect nobody had seen: the tray's compartments are a fixed 78px, so below
~440px `/posts`, `/articles` and `/settings` sit past the right edge with
nothing scrolling to reach them. Recorded in §9, not fixed — the tray is not
this brief's.

Contrast was re-measured rather than assumed: 107 text elements on `/posts`, 78
on `/kitchen-sink`, 0 below 4.5:1. The editor reports 11, all pre-existing and
none of them chips — ten are the galley's syntax colours sitting on the wax of
the selected line, and one is the deliberately transparent textarea over the
highlight layer.

## [2026-09-01] brief | 74: the chip row is a primitive, and the brief miscounted its callers

Shipped both items. `ChipRow` now renders `size`, `align` and `emphasis` in the
inspector — no `Select` left in the pane — and `/posts` is a grid of boards.

**The dispatch was wrong about its own premise and the agent corrected it.** It
claimed three places open-code a chip row. Only two do; the third — the narrow
editor's pane switcher — is `<Button variant={...} size="sm">` in a flex, and
**only its CSS comment calls it a chip row.** Converting it would have changed
its appearance and reached brief 59's layout. So the extraction took chip CSS
from two copies to one rather than, as instructed, to three. Worth remembering:
a comment naming a pattern is not evidence the pattern is there, and the
controller had propagated that comment into a contract.

Appearance was held by a control worth copying: for each adopted call site the
*deleted* declarations were transcribed out of `git show HEAD:` into a live
element beside the real one and computed styles diffed property by property —
0 differences across 3 chips × 25 properties and 8 chips × 20. A sanity
assertion confirmed the control carried the old classes and the subject the new
ones, so it could not collapse into its subject — the exact failure that bit
brief 66's guard.

Brief 64's "measured at 1280px only" gap is closed for `/posts` — 1024 down to
320 — and the outcome says **iframe-measured**, not resized-window, because the
tooling exposes no viewport control. Precision about method is the difference
between closing a gap and appearing to.

## [2026-09-01] finding | the tray is unreachable below 440px, and the galley fails on wax

Both found by brief 74 while measuring what brief 64 could not, both verified by
the controller, both filed as brief 75. Neither is a regression — they have
shipped since brief 64.

**The tray.** Its `@media (max-width: 768px)` branch sets `.cell--nav { width:
78px }`, fixed. At a 390px viewport the last three links sit at x = 230/308/386
with width 78, and `document.scrollWidth - clientWidth === 0` — so `/posts`,
`/articles` and `/settings` are off-screen with **no scroll to reach them.**

The reason it survived review is the interesting part. Brief 64's outcome note
says the `≤768px` branch "is written in grid multiples but was never measured".
It is written in grid multiples — 78 is 3 × 26 — and it is still broken.
**Grid-conformance is not fitting**, and a rule stated in units invites the
belief that satisfying the units satisfies the layout.

**The galley.** On the wax of the *selected* line, `.punct`/`.attr` measure
3.88:1 and `.value` 4.43:1. Brief 64 measured every colour against its own
surface and each clears 4.5:1 on paper; they fail only in a state a
once-per-element sweep never visits. `--wax-ink #3d3416` measures 8.87:1 on wax
and exists for exactly this — the design system already held the answer.

The generalisation for any future audit: **a contrast sweep that visits each
element once, in its default state, does not cover selected, hovered, disabled,
or sitting on a highlight.** That is now written into brief 75's scope.

## [2026-09-01] brief | 75: the tray fits at 320, and the galley bug was bigger than filed

**The brief's premise was wrong in both directions, and only measurement found
it.** `document.scrollWidth - clientWidth === 0` was true — but `ul.cells` *was*
an overflow-x scroll container, scrollWidth 312 against clientWidth 82 at 390px
and 12 at 320px. At 390 the three routes were reachable by an invisible,
undiscoverable scroll; at 320 they were genuinely unreachable, confirmed by
hit-testing after `scrollIntoView`. Worse than filed at 320, milder at 390.

Worth keeping: **the scroll was not the missing fix, it was the bug's
disguise.** A container that technically scrolls, in a 12px window on a 78px
strip, reads as "no overflow" to every check that asks whether overflow is
handled. The check that found it asked a different question — can a person
actually reach this — and hit-tested the answer.

The tray now divides into two courses below 640px, inside the same 78px strip,
so `--tray-h` never changed and `global.css` was never opened. The grid survives
where the spec put it: courses are 1 and 2 units, the strip is 3. **Only the
compartment width stopped being a multiple — and width was never in the spec**,
which dimensions a tray cell by height alone. That is the resolution to the
"grid-conformance is not fitting" tension: the rule was over-read, not wrong.

**The galley bug was bigger than reported.** `--wax-ink` was not losing to two
tokens; it was **never applying anywhere**. `.text` and `.component` were taking
graphite at 10.17:1 on wax — which passes, so nothing flagged them, and the
token existed unused. All eleven wax spans now measure 8.87:1.

The fix removes the cascade fight rather than winning it: every token colour is
written at zero specificity with `:where()`, so the wax mark's own
`color: var(--wax-ink)` wins **regardless of module emit order**. Emit-order
dependence was the actual defect; a specificity bump would have left it one
refactor from returning. The agent then re-ran the whole sweep against the
**production bundle**, because dev and prod concatenate CSS differently — the
precise reason that mattered here.

Measured in a real Chromium viewport via Playwright, twelve widths from 240 to
1280, and said so rather than implying it. Before/after full-page screenshots at
1280 are byte-identical on all four non-editor routes.

## [2026-09-01] finding | the health mark breaks the chrome's own rule below 768px

`ApiHealthDot.module.css` hides its label at `max-width: 768px`, so an offline
API is signalled by a 6px red tick and nothing else — the 320px tray reads
`NEWSPAPPER … SIGN OUT –`.

That contradicts `design-components.md` §5 by name: *the ink is never the only
signal — every tone has its own word.* The whole reason The Mechanical uses marks
instead of coloured badges is that colour alone is not a signal, and this is the
one place the chrome breaks its own rule. The `aria-label` survives, so the loss
is visual only — which narrows the fix without excusing it, since the person
most likely to miss a dead API on a phone is someone glancing at the tray.

Filed as brief 76 with the judgement left open: keep the word, differentiate by
shape, move the mark somewhere with room, or change the rule — but §5 and the
code must agree at the end. **A rule the code openly violates is worse than no
rule**, because it teaches the next reader that the rules are decorative.

## [2026-09-01] ingest | a ninth instance, and the first that was not a tool

Brief 74's agent, revisiting its own report after brief 75 landed, corrected
finding #1 against itself — and the correction is the most transferable thing
either brief produced.

Its reachability check was `document.scrollWidth - clientWidth === 0`. That
returned true, and the conclusion drawn from it ("nothing scrolls, so the routes
are unreachable") was *nearly* right for the wrong reason. `ul.cells` **was** an
`overflow-x` scroll container — scrollWidth 312 against clientWidth 82 at 390px
and 12 at 320px. The check asked whether the **document** overflowed; the
question was whether the **tray's own container** did.

In its words: *a check that passes because it never reached the thing.* That is
this repo's own pattern, arriving from a new direction — the first of the nine
that was not a build tool but a **measurement**. The check was correct, the
reasoning from it was correct, and it was aimed at the wrong object; nothing
downstream of a mis-aimed check recovers it.

Added to `green-because-nothing-ran.md` as #9, with the rule it yields: for
anything about what a person can see or reach, **hit-test it** —
`elementFromPoint`, a real viewport, an actual click — rather than inferring
from a container's own numbers. A scroll that exists is not a scroll anyone can
find.

Counts updated in `CLAUDE.md`, `status.md` and the page's own summary. The page
now opens by noting that eight of nine were tooling and the ninth was aim.

## [2026-09-01] brief | 76: the health mark keeps its word by spending width only when it has news

The chrome's last self-contradiction. `ApiHealthDot` hid its label below 768px,
leaving an offline API as a 6px red tick — hue as the whole signal, in the one
place §5 forbids it.

Settled in a design session before dispatch, because the obvious fix does not
exist: **the tick is 6 × 1px**, so hatching it, filling it or reshaping it is
invisible. Any hue-free distinction needs area, and hiding the word is precisely
what removed the probe's only content. The grilling also turned up that the
component had **three states and two tones** — `loading` and `online` both
`dim` — so the word had always been the only thing telling "checking" from "up",
at every width. And the 768px breakpoint was stale: brief 75 moved the tray's
real squeeze to 640px, so between 641 and 768 the word was hidden for nothing.

Shipped: two states; below 640px nothing renders when up, tick + full word when
down. The up word is **clipped, not removed**, so it stays in the accessibility
tree at the width where the sighted view gives it up.

**The verification is worth copying.** Hue-independence was proved by
screenshotting each tray strip in both states, converting to **greyscale**, and
diffing pixel by pixel: before, the states differed by **6 grey pixels** — the
tick itself — and after, by 628. A greyscale diff answers the actual rule (*is
this distinguishable without hue*) rather than the proxy question of whether a
colour changed. The accessibility tree was read through CDP rather than
inferred, and the pre-change component was built into its own production bundle
for a 0-subpixel comparison at 1280.

The brief-72 eslint suppression was re-checked rather than carried: still
required, but its stated reason named `loading` as "the honest first paint", and
`loading` no longer exists. The reason was rewritten to match what ships —
*never leave a suppression whose reason no longer holds*, working as intended.

Recorded, not filed: at 240px in the down state the widened session cell clips
the wordmark to `NEWSPAP`. Below the 320px floor, h-scroll 0, every route
reachable. Nobody had seen it because brief 75 measured the tray with the probe
6px wide — **giving the probe a word to carry is what put the brand cell under a
wide session cell for the first time.** A measurement is only as general as the
states it was taken in.

**`corpus/briefs/todo/` is empty again.**

## [2026-09-06] change | newspapper moves to Ward, and `/uploads/*` finally stops being public

Identity is Ward's. Deleted: the stateless 30-day HMAC session cookie,
`SESSION_SECRET`, the scrypt password check, the IP-keyed lockout, the `users`
table (schema v5), `POST /api/login`, `POST /api/logout`, `POST /api/password`,
the login page and the login island. Newspapper holds **no credential of any
kind**.

**The headline is not the cutover — it is `/uploads/*`.** That route was
`config: { public: true }` because headless Chromium fetches `<Image>` sources
mid-render carrying no cookie. On loopback the exposure was bounded by 32 bits
of ref entropy **and an unreachable port**; on the shared VPS only the entropy
would have been left, and `decisions-security.md` named this as the first thing
to revisit on exposure.

The expected fix was a render-scoped token, and the reason the original decision
rejected one — "more machinery than a local single-user app earns" — really had
stopped being true. It was rejected again anyway, for a better reason: **the
request can be removed rather than authorised.** `render/uploads-route.ts`
intercepts `/uploads/*` inside the render browser's own context and fulfils it
from disk — which is exactly what `render/fonts.ts` already did for
`@font-face` files, there for a CORS reason and here for a security one. The
precedent was sitting in the same directory.

That is strictly stronger than a token. No new bearer credential exists, so
there is no lifetime, no signing key, no leak path through logs and no
revocation story to get wrong. The route stops being public *at all*, so a ref's
entropy goes back to being an identifier instead of a security boundary. And
rendering no longer depends on the API being reachable, exactly as fonts already
did — it is also one fewer HTTP round trip per image per slide.

The cost is one coupling, and it is written down where it will be found:
`renderSlides` now needs the uploads database handle, and **a run that renders
images without passing it produces blank images**, because the fetch falls
through to the network and gets a 401. That is the intended failure and it is
loud; a silent fallback to an unauthenticated fetch is the thing that must not
happen. `render.test.ts`'s text-only fixtures pass nothing and are unaffected.

**The lockout was removed rather than retuned.** Tightening the numbers on
exposure would have solved a problem newspapper no longer has: there is no
credential here to brute-force. Login is Ward's, and Ward has its own lockout
with its own budget — the right place for it, since a per-app counter would have
guarded one of six front doors to the same accounts.

**The guard grew a third outcome.** 401 is no session; **403 is a live Ward
session holding no `newspapper` grant**, which must not redirect because signing
in again cannot fix it; 503 is Ward unreachable or newspapper's own app key
refused, which fails closed and is never reported as "signed out". The
`config: { public: true }` route convention survived intact — it was a good
pattern, and only what stood behind it changed.

**Tests got a fake Ward client rather than stubbed guards** (`ward/fake-ward.ts`),
so the real guard decides. That is what makes `ward.guard.test.ts`'s two most
valuable assertions meaningful: a session holding only `prm:user` gets a 403,
and an anonymous `/uploads/:ref` now gets a 401 rather than bytes.

595 tests pass, typecheck clean across core/api/ui. Nothing has been run against
a real browser or a deployed Ward, and **the rendering path in particular has
not been exercised end to end** — the interception is unit-shaped only.

## [2026-09-06] done | A documentation site at `/newspapper/docs`, almost entirely rendered

`docs/` — Astro + Starlight, built by `npm run docs -w @newspapper/docs-site`,
deployed at the estate's `/<project>/docs` convention.

**Exactly one page is authored.** This corpus already carries `api.md`,
`data.md`, `architecture.md`, `modules.md`, `configuration.md`, `commands.md`
and `markup.md` — the reference material a docs site would normally write for
itself. Restating any of it would create a second copy to keep in step with the
first, and the second copy always loses. So all 24 corpus pages are *rendered*
on every build, banner-marked and gitignored, and the only hand-written page is
an orientation index carrying the diagram. `@newspapper/core`'s public barrel is
TypeDoc'd alongside them.

The index deliberately points a first-time reader at
[green-because-nothing-ran.md](./wiki/green-because-nothing-ran.md) before
anything else, because a suite that is green because it never reached the code
is the thing most likely to mislead someone picking this repo up.

**One archify diagram** of the compile pipeline, `.wzd` → HTML → Chromium →
1080² JPEGs, drawn so two facts are visible rather than asserted: the slide is a
real DOM before it is an image, and RSS is a *library to write from* rather than
a pipeline that produces a post. The third card records the `/uploads/*` fix —
the request is removed rather than authorised, so no new bearer credential
exists.

**The docs are on the board.** `wiki/design.md` §1's north star — the paste-up
board — is enforced rather than quoted: **zero radius everywhere** (Starlight
rounds code blocks, asides, cards and the search box by default; all squared
off), the **26px non-photo blue grid** printed under everything at an opacity
that keeps it from competing with type, and **only the two physical shadows** —
anything waxed onto the board gets the hard short one and nothing else gets
anything. Asides carry a left rule in rubylith or wax rather than a tinted pill,
because §1 says state is a *mark*, not a colour badge. Archivo and Spline Sans
Mono, as in the app; code on the site is galley.

The workstation/artwork separation is respected: none of the warm-industrial
slide palette appears here. These docs are board, graphite and marks.

595 tests pass. `docs` added to the root `workspaces` array; `lint` and
`fmt:check` glob `core/src`, `api/src` and `ui/src` explicitly, so neither picks
the docs workspace up.

**Pre-existing and untouched:** `npm run lint` reports one unused `db` binding
and `fmt:check` flags three `api/src/ward/*` files. Both predate this change and
are left alone.

## [2026-09-27] todo | an improvements sweep files 26 briefs (77–102)

A read-only audit across correctness, security, performance, coverage, debt and
DX — five parallel finders plus controller vetting; ~40 raw findings, 26 filed
after re-reading/reproducing each. Nothing in the code was changed. The backlog
now sits in `briefs/todo/`.

**The headline is security, and it is the first audit since newspapper left
loopback for the shared VPS.** Brief 77: the Ward guard tests the *raw* request
URL while Fastify routes the *decoded* one, so `GET /%61pi/posts` and
`POST /%61pi/posts` skip auth entirely — anonymous full read/write of the whole
API on the public origin. Reproduced with `app.inject` against a fake Ward, no
cookie. One-line fix (guard on `req.routeOptions.url`). Brief 85: RSS body fetch
follows attacker-controlled feed links with no host allowlist (SSRF to
loopback/metadata) and no size cap. Brief 79: the 500 handler echoes internal
exception text.

**The base-path work (HEAD) shipped half-done.** Brief 78: post links use raw
`/?post=` hrefs (off-app under `/newspapper/`) and thumbnails, the image picker
and the live preview all request un-prefixed `/output`·`/uploads` URLs (every
image 404s in production) — while `lib/api.ts` gets it right.

**The Ward move's new code is largely untested** (88 uploads-route interception,
89 the real Ward client — only the fake runs, 90 render route/`/api/me`/UI),
**local dev cannot authenticate at all** (84), a **crash mid-migration bricks the
DB** (86, `db.exec` is not transactional), and **the docs still describe the
deleted login system** and ship it to the public docs site (83).

Performance (measured): browser-launch race orphans a Chromium (92), no render
timeout hangs the SSE forever (93), output-dir collision (94), N+1 + full-markup
list payloads (95), sequential source fetch (96), full-res thumbnails (97).
Plus: autosave races (87), a parser stack-overflow that blanks the editor with no
ErrorBoundary (98), eight hand-rolled repo-root paths (99), advisory-carrying
production deps (100), a publish-ENOENT status/path leak (101).

**Housekeeping:** `bash corpus/lint.sh` reports three findings, all false
positives from a single stale `ABANDONED_ROOTS` entry — `docs/` was retired to
corpus on 2026-08-27 but re-added as the Starlight docs workspace on 2026-09-07,
and briefs 83/100 are the first corpus files to reference it since. Brief 102
drops that one line; do it first to restore a clean lint. The sweep's tooling
also left a stray untracked `:memory:` SQLite file in the repo root (a
`getDb(':memory:')` from a scratch script resolving against the repo cwd) — safe
to delete.

## [2026-09-27] done | Brief 84 — local dev signs in through a local Ward; the root `.env` finally reaches `npm run dev`

Neither of the brief's options: on the owner's call, local dev runs Ward's
container and the UI dev server proxies `/ward`, `/ward-api` and the API's paths
under `/newspapper/`, so the browser sees the deploy's single origin and the
guard runs unchanged. Decision in `decisions-security.md`; setup in
`configuration.md` ("Local sign-in").

A tenth green-because-nothing-ran, found on the way: `dotenv/config` reads `.env`
from the working directory, and `npm run dev` runs the API in `api/`, so the
root `.env` had never reached the dev server. Both dev scripts now load it with
Node's `--env-file-if-exists=../.env`.

Browser-verified against the local Ward on a scratch database and upload store.
608 tests pass; build clean. `npm run lint` fails on a pre-existing unused `db`
in `api/src/server.ts:19`, not touched here.

## [2026-10-02] done | Brief 102 — the corpus linter stops calling docs/ abandoned

`corpus/lint.sh` no longer lists `docs/` as abandoned: the Starlight docs-site
workspace re-created it on 2026-09-07. The other four retired roots were
re-checked and stay. Lint is clean again with the full backlog in `todo/`.

## [2026-10-02] done | Brief 77 — the guard decides from the matched route, closing anonymous API access

The critical one. The Ward guard decided from the raw URL while Fastify routes
the percent-decoded one, so `/%61pi/posts` reached the real handler with no
session: anonymous read and write of the whole API on the public origin. It now
guards on the matched route pattern as well (`requiresSession`), and nine new
tests cover every encoded spelling the sweep reproduced. Static-plugin requests
do carry a matched pattern (`/output/*`), which the encoded output test proves.

## [2026-10-02] done | Brief 85 — RSS fetches: public addresses only, per-hop checks, capped bodies

Feed item links, and feed URLs, are now fetched only to public http(s)
addresses, with every redirect hop re-checked and bodies capped (2 MB for
articles, 10 MB for feeds). Before this, a hostile feed could make the server
fetch loopback or the metadata address and show the answer as an article, or
stream it gigabytes. Injected fetch and DNS tests prove internal targets are
never requested. A DNS-rebinding residual is documented in `safe-url.ts`.

## [2026-10-02] done | Brief 79 — 5xx bodies are generic; three security decisions recorded

5xx responses carry a generic body; the exception text stays in the server log.
4xx messages are unchanged. Also folded briefs 77, 85 and 79 into
`wiki/decisions-security.md` as three new entries.

## [2026-10-02] done | Brief 80 — npm run lint is green again

`npm run lint` is green again: one unused import left by the Ward move.

## [2026-10-02] done | Brief 81 — vitest collects .test.tsx too

The vitest `include` globs match `.test.tsx` as well, before the first component test lands. A throwaway `.tsx` test was collected under the new glob and not under the old.

## [2026-10-02] done | Brief 78 — under /newspapper/, links stay in-app and images load

Post links, post and picker thumbnails, and the preview canvas's images carry the base path, so under `/newspapper/` they stop leaving the app or 404ing. Vitest gained the UI's `@/` alias so components are importable in tests.

## [2026-10-02] done | Brief 86 — migrations are transactional per step

Every schema migration step now commits with its `user_version` bump in one transaction, so a crash mid-rebuild rolls back to an openable, re-migratable database instead of one with no `posts` table. A test makes the real v3 → v4 rebuild fail between DROP and RENAME to prove it.

## [2026-10-02] done | Brief 87 — editor saves are single-flight

The editor's saves go through a single-flight queue (`saveQueue.ts`): one POST per new post, writes in order, and the last edit always the one that lands. The `updated_at` precondition was left for the owner's call.

## [2026-10-02] done | Brief 100 — production dependencies carry no advisories

Production deps carry no advisories: `@fastify/static` 10.1.5 (a major, no behaviour change found), `fastify` 5.12.5, and in-range transitive fixes.

## [2026-10-02] done | Brief 101 — publishing with a deleted output folder is a clean 404

Publishing a post whose render folder is gone answers a clean 404 instead of a 409 carrying the filesystem path; unexpected publish errors now go to the generic 500 handler.

## [2026-10-02] done | Brief 82 — User is the real /api/me shape; UserRecord deleted

The fossil `UserRecord` type is gone; `User` is now the real `/api/me` shape `{ subject, username }` in core and the UI mirror, and the route is typed with it.

## [2026-10-02] done | Brief 83 — the docs describe Ward, the VPS and the base path

Documentation pass for the Ward, VPS and base-path moves: README, CLAUDE.md and ten wiki pages now match the code. Filed brief 103 for the dead Settings password form found along the way.

## [2026-10-02] done | Brief 103 — Settings points at Ward instead of a dead password form

Settings no longer shows a password form for a route that no longer exists; it points at Ward's account page instead.

## [2026-10-02] done | Brief 88 — the render-time upload interception is tested end to end

The render-time uploads interception is now tested end to end: a real upload renders red with the db and blank without it, traversals are not served, and the suite fails if the route glob or the interception is broken.

## [2026-10-03] done | Brief 91 — one Chromium guard for every browser test, plus a CI workflow

All five Chromium test files share one guard (skip loudly locally, fail under CI), verified in all three modes, and a CI workflow runs the full gate with CI=1. It has not run yet: nothing is pushed.

## [2026-10-03] done | Brief 89 — the real Ward client is tested; a JWKS-outage bug filed

The real Ward client is tested: signature and claim checks, introspection's fail-closed mapping, the cache and in-flight dedupe, each with a mutation that breaks it. A JWKS outage was found to answer 401 instead of 503; filed as brief 104.

## [2026-10-03] done | Brief 104 — a JWKS outage fails closed with 503

A Ward key-set outage now fails closed with 503 instead of telling the person they are signed out (401); token problems, unknown kid included, stay 401.

## [2026-10-03] done | Brief 90 — the render route, /api/me, api() and the router base path are tested

The render route (pixels from a real upload), `/api/me`'s narrowing, the UI's `api()` wrapper and the router's base-path call sites are tested, each against the mutation it guards.

## [2026-10-03] done | Brief 92 — the render browser can't be orphaned, and failed setups close their context

The render browser can't be orphaned by concurrent launches (one shared in-flight launch, and close waits for it), and a render whose setup fails still closes its context.

## [2026-10-03] done | Brief 93 — a stuck slide times out instead of hanging the render

A slide that never settles (content or fonts) now fails within 20 s / 10 s with a clear error, closing its page and context, instead of hanging the render and its SSE stream forever.

## [2026-10-03] done | Brief 94 — renders reserve their output directory when they pick it

Two renders started together can no longer write into the same output directory: the directory is reserved (created) when it is picked, and a failed render removes its reservation.

## [2026-10-03] done | Brief 95 — list routes: no N+1, no unused markup or bodies

The post, render and article lists stop doing N+1 queries and stop shipping data the UI never shows: `/api/posts` 101 → 2 statements and 583 → 21 KB, `/api/renders` 301 → 1 statement, `/api/articles` 417 → 48 KB.

## [2026-10-03] done | Brief 96 — RSS sources are searched four at a time

RSS sources are searched four at a time instead of one after another: six 300 ms sources went from 1815 ms to about 600 ms, with identical results and error isolation.

## [2026-10-03] done | Brief 97 — the post grid loads a small thumbnail

The post grid loads a 220 px thumbnail made once at render time (about 21 KB) instead of each post's full 1080 px slide (150-950 KB); older runs fall back to the slide, and the export leaves the thumbnail out.

## [2026-10-03] done | Brief 98 — the parser caps nesting; the editor has an error boundary

A document nested thousands deep no longer crashes the parser (one diagnostic past 200 levels), and the editor sits in an error boundary, so one bad post can't blank the app or lock itself out.

## [2026-10-03] done | Brief 99 — one module knows the repo root; OUTPUT_DIR override

One module (`core/src/util/paths.ts`) now knows where the repo root is, and every root derives from it, with a new `OUTPUT_DIR` override. It is deliberately not `NEWSPAPPER_OUTPUT_DIR`, which compose already uses for the host mount.

## [2026-10-03] check | Brief 99's Docker build, now that Docker is available

The image builds (1.44 GB), and inside it `core/src/util/paths.ts` resolves the repo root to `/app`, output to the `/app/output` volume and the database and uploads under `/data`. Brief 99's one unverified item is closed.

## [2026-10-04] change | Removed the GitHub workflow brief 91 added (`.github/workflows/ci.yml`): the owner wants no GitHub runners or GitHub-specific automation in any repo. The same gate is now `npm run gate` (build, test, lint, corpus lint with `CI=1`, so a missing Chromium fails it), run by hand or by the deploy.

## [2026-10-07] todo | brief 105 filed — the Reader, a FreshRSS-style zone for following, reading and clipping

The owner pointed at [FreshRSS](https://freshrss.org/) and asked for a place in
the app to see their feeds, read articles and find ideas for posts. Today RSS is
only a keyword search that keeps nothing, so there is nowhere to just read.

Brief 105 stores feed items (schema v6), refreshes them in the background, and
adds a three-pane reader at `/reader` that absorbs `/articles`. Of FreshRSS it
takes categories, unread counts, read state, mark-all-read and keyboard
navigation. Favourites become "save to library", with a new note field.

Three owner decisions are open at the top of the brief: whether the Reader
replaces `/articles`, whether articles render as sanitized HTML (one new pinned
UI dependency, DOMPurify), and that "inspire" means clip and copy. The last one
is fixed by `decisions.md` (a saved article is a reference, not a pipeline
input), so the brief rules out a "start a post from this" button rather than
re-proposing it.

Found while scoping, and written into the brief so the build doesn't learn them
the hard way:
- `fetchFeed` drops undated items and prefers plain text over HTML.
- Search writes the item URL as `articles.guid`, so the reader must dedupe on
  the URL too.
- SQLite `LIKE` folds ASCII only, which breaks the locked keyword rule for `ș`.
- DOMPurify passes input through untouched where it is unsupported, so the
  sanitizer test must assert support first.

## [2026-10-09] done | brief 105 — the Reader replaces `/articles`

The owner took the recommended answer to all three decisions. Feed items are
stored in `feed_items` (schema v6), refreshed in the background every
`READER_REFRESH_MINUTES` with conditional GET and purged past
`READER_RETENTION_DAYS`. `/reader` reads them in three panes, with keys, and
saves to the library with a note. The brief's outcome note lists the choices it
left open.

Checked in a real browser against the six real feeds, which found two bugs the
tests had not:
- Copy quote could never be used: React 19 rewrote the item's `innerHTML` on
  the re-render that selecting text causes, which collapsed the selection. The
  `{ __html }` object is memoized now.
- The loading skeletons named themselves with `aria-label` on role-less
  `div`s, which nothing announces.

Testing the sanitizer found the tenth entry for
[green-because-nothing-ran.md](wiki/green-because-nothing-ran.md): under
happy-dom, `DOMPurify.isSupported` is `true` and nothing is sanitized, so the
suite runs in real Chromium.

Three wiki pages were at the cap, so each split along the same seam: the
reading side went to `api-reader.md`, `data-reader.md` and
`modules-reader.md`. The brief's "one API process, under pm2" was wrong about
pm2: production is a single container process. The assumption itself holds.

Not deployed. Production's database has not been through the v6 migration;
back it up before the deploy.

## [2026-10-09] todo | briefs 106 and 107 filed — the source pane's wax highlight clips letters; the docs-site sync omits four wiki pages

Both found during the README refresh. 106 is unconfirmed in a browser: the
likely cause is paint order, each wax token's 0.35em left bleed covering the
last glyph of the token before it (`Marks.module.css:141-147`,
`SourcePane.tsx:128-148`). 107 is confirmed: `PAGES` in
`docs/scripts/sync-corpus.mjs:27-52` is a hand-kept allowlist that lacks
`api-reader`, `data-reader`, `modules-reader` and `migrations`, and the
sidebar in `docs/astro.config.mjs` is hand-listed too. Nothing fixed.
Also checked `overview.md` and the docs-site home for the old LLM/news pitch:
both are already current.

## [2026-10-13] decision | brief 23: local accounts and "Sign in with Ward", on the shared library

Newspapper has accounts again and Ward is a second way in. The shared library
(0.2.0) is vendored at `api/vendor/ward/` and `ui/vendor/ward/`; `api/src/ward/`
now wires it, the old client, its types, the fake Ward and `GET /api/me` are
gone, along with `jose`, the dev `/ward` proxy and the three old `WARD_*`
variables. A login page with the Ward button, Settings sections for the password
and the Ward link, and `npm run seed --workspace=api` are new. The call
[decisions-accounts.md](wiki/decisions-accounts.md) records: `routePrefix` is
`/api/auth` because the proxy strips only the base; the cookie's `Path` is the
base, not `/api`, because `<img>` requests for `/output/*` and `/uploads/*` must
carry it (no `inject` test can see that); `/uploads/*` stays guarded, against the
brief's text, because the corpus closed it on 2026-09-06 and the renderer reads
from disk; and there was nothing to migrate, since no table holds a user key.
Revision notes on [decisions-security.md](wiki/decisions-security.md) (lockout
back, password route back, Ward-only identity revised, local-dev proxy gone);
that page shed its two hardening calls to
[decisions-hardening.md](wiki/decisions-hardening.md) to stay under the size cap.
Also updated: `configuration.md`, `api.md`, `data.md`, `migrations.md`,
`architecture.md`, `chrome.md`, `dependencies.md`, `overview.md`, `status.md`.

Not deployed. Production needs `NEWSPAPPER_BASE` in the container's environment
(the API now reads it), the `WARD_OIDC_*` set, Ward's client registration for the
callback `<origin>/newspapper/api/auth/ward/callback`, and the seed run. Not
exercised in a browser: the Ward round trip past `POST /api/auth/ward/start`.
`core/src/util/config.ts` still names the old variables in a comment (core was
out of scope). The docs-site sync allowlist (brief 107) lacks the new pages.

## [2026-10-18] todo | brief 108 filed — the docs site moves from Starlight to Docusaurus

The owner's call (2026-10-18), one brief in every repo with a docs site. 108 keeps the URLs and The Mechanical. Its sync discovers pages, which does 107. Two repo rules meet it: the docs workspace cannot be `"type": "module"` (Docusaurus's build fails), and Docusaurus brings cheerio in transitively, so the brief asks the owner first. Building the corpus found one link into `wzd_auth` and four stale anchors into `decisions.md`. The deploy waits on vps-deploy brief 11.

## [2026-10-19] done | brief 108 — the docs site is on Docusaurus; 107 superseded by it

108: `docs/` moved from Starlight to Docusaurus 3.10.2 at the same base and URLs, light only, The Mechanical ported onto Infima's tokens. The sync now discovers pages, so the four pages 107 named plus `decisions-accounts` and `decisions-hardening` are published (owner: publish all six, `DENY` empty), and 107 moved to `superseded/`. Owner's answer on cheerio: allowed transitively in the docs workspace only (`dependencies.md`). The docs workspace is the one package without `"type": "module"` (`decisions-tooling.md`, `CLAUDE.md`). Four stale anchors pointed at headings that had moved to `decisions-authoring.md`. Found: building from the repo root with `npx docusaurus build docs` loses `docs/package.json`'s browserslist and renders Docusaurus blue; use the workspace script. Not deployed; waits on vps-deploy brief 11.

## [2026-10-19] done | brief 106 — the galley's wax no longer covers letters

106: confirmed in the browser at a device scale of 3 — every waxed token's 0.35em `box-shadow` bleed covered about half of the previous token's last glyph, because inline boxes paint in tree order. `SourcePane` now wraps each run of selected tokens in one `WAX` span laid under the text (`z-index: -1` in the `<pre>`'s new stacking context), and the tokens take `--wax-ink` from `.onWax`. The bleed stays 0.35em; `design-components.md` dropped the comps' 20px with the reason. `SourcePane.wax.test.ts` counts each glyph's ink in Chromium with and without the wax, and was watched failing on the old code (10 and 7 covered glyphs). `chrome.md` records the hazard for any mark that reaches past its box.

## [2026-10-31] maintenance | `.env.example` boots as copied; the README images checked

A README refresh pass with the readme-docs standard. Following the README's own run steps, `npm run dev` failed: `.env.example` set `WARD_OIDC_ISSUER` with an empty client key, and the API stopped with "WARD_OIDC_ISSUER is set but WARD_OIDC_CLIENT_KEY is not". The five `WARD_OIDC_*` lines are now commented out, as [configuration.md](wiki/configuration.md) already describes an unset issuer as the local-accounts-only default; Ward's `seed.mjs` still writes them. With that, `npm install`, `npm run seed --workspace=api` and `npm run dev` work, and the API answers `/api/health` on port 3001. The README itself is current. `docs/images/shots.md` said the demo capture signs in through the local Ward; it now makes a local tester account. `editing.gif` predates brief 106's wax fix, and its demo posts are written by hand, so its retake is a todo (brief 01 since 2026-11-03); the other three images are unaffected.

## [2026-11-02] maintenance | Briefs reset

Part of an estate-wide reset. The seventy briefs in `briefs/done/` and the superseded 107 are
folded into the wiki and deleted; brief numbering restarts at 01. The last commit that held them
is `5d71ed4`: read one with `git show 5d71ed4:corpus/briefs/done/105-the-reader.md`. Brief
numbers in the entries above refer to that set; "brief 23" in the 2026-10-13 entry is Ward's.
`briefs/superseded/templates-warm-industrial/`, the nine retired template documents kept as
reference, went with them; design-systems.md says where to find them in that commit.

The wiki's decisions pages already held the briefs' calls and now name the work and its date
instead of a number. status.md drops its brief catalog and wave table for a dated line per area;
it also said the accounts change was not deployed, which Ward's record of the 2026-10-13 cutover
contradicts, and it now says so and leaves the Reader's production state for the owner to check.
overview.md no longer points at a brief archive. Code comments, test titles, the root CLAUDE.md,
README, PRODUCT.md and DESIGN.md no longer cite brief numbers; the vendored Ward library is
untouched.

## [2026-11-03] todo | brief 01 — retake the editing GIF after the wax fix

Promoted from the todo `retake-editing-gif-after-the-wax-fix` in an estate-wide
grill with the owner, with the todo's acceptance as the spec. The todo is
deleted; the brief is its record.

## [2026-11-04] todo | Brief 02: the API runs built JavaScript, started by node

From the owner's memory review of the VPS (vps-deploy's `memory-on-the-box` research): newspapper's
container is the second largest on the box (138 MB; its tsx process 127 MB plus 58 MB in swap) and
starts through two `npm` processes. The owner decided the apps on the box run built JavaScript and
start with `node` directly, which revisits the "runs from source under tsx" choice for the API.

## [2026-11-04] done | Brief 02: the API runs built JavaScript, started by node

The image's `CMD` is `node api/dist/server.js`: `core` and `api` compile with `tsc` into `dist/`,
and the runtime stage installs production dependencies only, so npm, tsx and the dev tooling are
gone from the container. `core`'s exports gain a `newspapper-built` condition pointing at `dist/`
ahead of the `.ts` default, which the image sets through `NODE_OPTIONS`; tsx, Vite and vitest keep
reading source. tsc rather than a bundler because `core` counts `..` from its own file to find the
repo root. Idle memory measured locally went from 175 MiB to 87 MiB. With node as PID 1 the
server now exits on SIGTERM itself, or `docker stop` would wait ten seconds. The revisit of "runs
from source under tsx", which no decisions page held, is in decisions-tooling.md; commands.md,
configuration.md, dependencies.md, modules.md, architecture.md and status.md follow. vps-deploy's
`cutover-oidc.ts` still seeds with `npm run seed` in the container and needs `node
api/dist/seed.js` instead.

## [2026-11-05] todo | A text selection in the galley hides the text it selects; brief 01 held

Retaking `editing.gif` (brief 01) in the local app, signed in as a tester on a scratch
database. With a caret in slide 1's heading, the element's wax run lies under the text and every
glyph is whole, so the 2026-10-19 fix holds. Selecting the heading's text, the gif's first beat,
hides it: the textarea's `::selection` is opaque wax with transparent ink, laid over the galley.
The rule dates from the editor's first commit, and the 2026-10-09 gif shows it too. Per the
brief, no source change and no new gif: the todo `galley-text-selection-hides-the-selected-text`
records it, and brief 01 stays in `todo/` until the owner chooses between fixing the selection
first or retaking without the held selection frame. Notes for the retake: `agent-browser record`
drops idle time, so step and screenshot instead; the post's text can be read off `slides.gif`
(slide 3's text is `<Text size="lg">`, slide 4 is `<Quote size="lg" by="...">` with a `<Source>`
ending in `{date}`); the preview scrolls in its column element, one slide every 421 px at
1280×800.

## [2026-11-05] brief | Brief 03: a galley selection keeps its text

The todo `galley-text-selection-hides-the-selected-text` (found while
retaking the editing GIF) is promoted to brief 03 at the owner's request
for more work. The owner put README retakes off the same day, so brief 01
stays blocked after 03 lands.

## [2026-11-05] done | Brief 03: the galley paints its own text selection

The textarea's `::selection` was opaque wax with transparent ink, painted above the galley, so a
selected range was a blank bar a full 23 px line tall. It is now transparent ground and ink, and
`SourcePane` shows the textarea's range while it has focus and is not collapsed: the ground on a
second `<pre>` under the galley (the same text, unpainted, the selected characters in one span on
wax, 15 px tall like the wax run, no bleed), the ink by a `text-selection` mark that gives the
tokens `.onWax`. Ruled out: the textarea's own glyphs in wax-ink (a highlight box is the line
box, and its glyphs are regular and upright), and a ground on the galley's tokens (it would cover
the oblique comments' overhang). `SourcePane.wax.test.ts` gains four Chromium cases (selected
glyphs keep their ink, wax-ink on every selected token, the ground's height and edges against the
run and the characters, a caret and blur paint nothing); all four failed on the old CSS with
every selected glyph at 0 ink. Checked at 1280×800 in the local app on a scratch database.
Firefox not checked (not installed). Open for the owner, in open-questions.md: a selection inside
the waxed element is wax on wax and shows no extent. The todo
`galley-text-selection-hides-the-selected-text` is deleted; brief 01 stays blocked on the owner's
README retakes.

## [2026-11-06] todo | Brief 04: a fetch connects only to the address it checked

The owner chose to close `safe-url.ts`'s accepted DNS-rebinding gap now
rather than file a todo: a feed decides what newspapper fetches, so it is
more exposed than ro-housing's pasted links (its todo
`check-every-hop-of-a-pasted-link` stays). Brief 04 resolves once per
connection through a vetting dispatcher (the `undici` package pinned to the
production Node's bundled version), judges NAT64 and IPv4-compatible IPv6 as
the IPv4 they carry, blocks 6to4, and tests a simulated rebinding against a
loopback server. The recipe came from a look at hyperlight-dev/hyperagent on
2026-11-06.

## [2026-11-06] decision | Selections leave the wax: non-photo blue, brief 05

The owner settled the open question from brief 03: a text selection gets a
colour of its own, everywhere in the chrome, not a deeper wax on the
overlap, and picked non-photo blue. Measured the same day: at the grid's
strength it is 1.05:1 against wax (hue only), so brief 05 uses it at 80%
over paper, `#99c5ed`, graphite 7.8:1 on it and 1.3:1 against wax. The
open question moved to "Settled".

## [2026-11-06] decision | Brief 04 without undici; brief 05's colour confirmed

Asked why brief 04 needed the `undici` package, the owner chose no new
dependency: `safeFetch` makes its requests with `node:http` and
`node:https`, whose `lookup` option vets the address the socket connects
to, behind a small adapter that hands callers a web `Response` (with the
decompression `fetch` used to do). The IPv6 forms and brief 05's
`#99c5ed` ground were taken as written.

## [2026-11-06] done | Brief 04: a fetch connects only to the address it checked

`safeFetch` checked a host's addresses at resolve time, and `fetch` resolved
the name again to connect, so a feed's DNS could swap a private address in
between. Requests now go through `node:http`/`node:https` with a vetting
`lookup`: the connection resolves once, through the same check, and the
socket gets only addresses that passed. A small adapter returns a web
`Response` (gzip, deflate and br undone; no body on 204/205/304; aborts
reject), so the fetchers and their injected-`fetch` tests are unchanged, and
no dependency was added. A connect-time refusal returns `null`, like a
resolve-time one. Tests use a loopback server, reached through a test-only
`connectTo` that runs after the check; the rebinding test gets a 200 from
that server when the check is removed. NAT64 and IPv4-compatible IPv6 are
judged as their IPv4, the hex mapped form is caught, and 6to4 is refused.
Checked against three real seed feeds over TLS. Full `npm test` and the gate
were not run here (Chromium, shared machine). Code `725a41a`; on the board as
ready for deploy.

## [2026-11-06] done | Brief 05: a text selection is non-photo blue

Every text selection in the chrome is now `--non-photo-select` (`#99c5ed`,
non-photo blue at 80% over paper) under graphite, not wax, so a selected word
inside the galley's selected element shows its extent. The global
`::selection` takes the token. In the galley the ground could not stay on
brief 03's second `<pre>`: the wax run is an inline stacking context, its wax
and text painted together, so that layer could only sit under the wax or over
the text. The ground is now a wrapper in the galley's token tree, split at the
run's edge: behind the text at `z-index: -1` off the run, an ordinary inline
box inside it (a negative layer there paints under the run's own wax). The
run moved to `z-index: -2` so its bleed can't cut into a selection that stops
where it starts. Selected tokens take graphite from `.onSelection`. The
galley's Chromium test checks blue and graphite on and off the run, the
blue's extent inside it, no gap across the run's edge, and `::selection`'s
computed colours; six of its cases fail on the old code. `design.md`'s
Non-Photo Rule names the exception. Gate and full `npm test` not run here
(Chromium, shared machine). Code `910d5eb`; on the board as ready for deploy.

## [2026-11-06] maintenance | dependencies.md: scrape HTTP is node:http since brief 04

The "no axios" row said HTTP is native `fetch`; since brief 04 the scrape
requests use `node:http`/`node:https`, still with no HTTP dependency. The row
says so and links the engineering decision.

## [2026-11-07] done | Brief 01: the editing GIF retaken after the wax fix

At the owner's request, `docs/images/editing.gif` is retaken with the same post and beats as the
2026-10-09 GIF, in the local app on a scratch database, signed in as a tester. The selected
element's wax now lies under the text, every glyph whole, and the selected range is non-photo
blue (brief 05). `shots.md` dates the row and records the new capture: a Chromium screencast that
keeps each frame's timestamp, the post at `/?post=1` (the dev server's base is `/` unless
`NEWSPAPPER_BASE` is set), and post 1's markup put back before each take since the editor
autosaves. `CLAUDE.md` and the `editor.webp` row still name `/newspapper/` for the local UI; left
for the owner. Commit `2ad75ef`; the brief is
[done](briefs/done/01-retake-the-editing-gif-after-the-wax-fix.md).

## [2026-11-09] todo | Brief 06: a post as a video, with HyperFrames

From the owner's review of popular agent repos: heygen-com/hyperframes
renders HTML to deterministic MP4. Newspapper already compiles a post to
HTML and screenshots it in Chromium. The brief starts with a half-day spike
that compares frames against the JPEGs before anything is built. It records
the runtime cost: FFmpeg, and Puppeteer's own Chrome in the image. It waits
on the owner's grilling on 2026-11-10. See the
[brief](briefs/blocked/06-a-post-as-a-video-with-hyperframes.md).

## [2026-11-10] todo | Briefs 07-11: the owner's three estate calls, as five Newspapper briefs

From the owner's calls of 2026-11-09 (Base UI 1.9.0 everywhere, whole apps on Tailwind v4, the researched conventions enforced in each repo). Each brief was written against measurements on a scratch copy; nothing in the repo changed. Order: [07](briefs/done/07-base-ui-1-9-0.md) the bump (`ui` only, nests under `ui/node_modules`), [08](briefs/done/08-the-house-style-harness.md) the harness and the single-to-double-quote reformat (6,768 lines at width 100), [09](briefs/done/09-base-ui-by-the-conventions.md) the conventions, [10](briefs/done/10-the-ui-to-tailwind.md) Tailwind, [11](briefs/done/11-the-api-in-the-code-structure.md) the API structure. Findings that changed the plan: the `core` and `api` tsconfigs exclude 49 test files (117 errors hidden, an eleventh "green because nothing ran"); the Tailwind decision in `decisions-engineering.md` does exist; the wax test selects CSS-Modules class substrings; the preview shares no CSS with the render; `global.css` has 11 `@font-face` rules, not 12; the API has no validation, no zod and no store layer. They wait on the owner's grilling of 2026-11-10.

## [2026-11-10] blocked | brief 06, a post as a video

The owner's grilling of 2026-11-10 answered Q37: "no reels support yet".
[Brief 06](briefs/blocked/06-a-post-as-a-video-with-hyperframes.md) moved to
the new `briefs/blocked/` folder, blocked until the owner asks for video
export. Briefs 07-11 (Base UI 1.9.0, the harness, Base UI conventions,
Tailwind, the API structure) don't depend on it.

## [2026-11-10] todo | Briefs 07-11 revised to the owner's grilling, and brief 12 added

The owner's grilling of 2026-11-10 (and the technical calls beside it) changed the five estate briefs. **07** (Base UI 1.9.0): release flow on `main`, parity "close enough", the line about brief 06 dropped. **08** (the harness): `house-style` vendored with a `house-style:sync` script instead of a tarball (Q6), width 120 not 100 (Q8, Q51: the reformat costs 7,912 lines in 234 files, 1,144 more than at 100), `noUncheckedIndexedAccess` deferred to a later brief (Q50), the 187 test `!` become warnings (Q47), the 46 components and 12 route plugins move to named exports in the reformat step (Q49), and the Dockerfile gets one `COPY tsconfig.base.json` line. **09** (Base UI): `ChipRow` splits into `RadioGroup` filters and a guarded `ToggleGroup` picker (Q41, Q57), form dialogs set `disablePointerDismissal` (Q58), wrappers stay in `components/ui/` (Q59), jsdom tests only for wrappers with logic and tests select by role (Q60, Q62); no phone navigation panel exists, so the `Drawer` rule (Q40) has nothing to apply to. **10** (Tailwind): a Light / Dark / System switch with light on a first visit and `data-theme` through `@custom-variant` (Q18), parity "close enough" (Q19), the 14 px root moves onto `body` (Q44), `max-sm:` and `max-md:` with the one-pixel edge accepted (Q62), galley hooks are `data-testid`. **11** (the API): Q43, Q52, Q53 (the 7 streams exempt), Q55 (schemas in the feature folders), Q56 recorded; the deploy stays as it is (Q1). Every brief now says "commits pushed to `main`, no branch, no pull request" (Q4, Q31). New: [brief 12](briefs/done/12-a-redesign-with-hallmark-on-the-estate-board.md), a redesign with Hallmark on the estate board (Q39). Brief 06 stays in `blocked/`, untouched.

## [2026-11-10] done | Brief 07: `@base-ui/react` 1.5.0 to 1.9.0, pinned exactly in `ui`

One commit (`chore(deps): @base-ui/react 1.9.0`): `ui/package.json` and `package-lock.json` only. The lockfile resolves one copy, hoisted at `node_modules/@base-ui/react` 1.9.0 (not nested, unlike the brief's scratch copy), with eight entries changed (`@base-ui/utils` 0.5.0, floating-ui, reselect, use-sync-external-store). `CI=1 npm run gate` green before and after, 944 tests in 76 files, no "DID NOT RUN" banner.

## [2026-11-11] done | Brief 08: the house-style harness

`vendor/house-style/` (1.0.0, `npm run house-style:sync`), the house Prettier format in one reformat commit (248 files, 8,675 lines deleted, proved a no-op by an esbuild bundle compare of 285 files), a `tsconfig.base.json` with `verbatimModuleSyntax` and `erasableSyntaxOnly`, `core` and `api` typechecking their 49 test files (the eleventh "green because nothing ran", 118 errors fixed with the tests' own types), named exports for 44 UI files and 12 route plugins, the house ESLint config (113 no-op assertions fixed, 18 promises, 4 non-null assertions; 120 test `!` and 42 conditional skips left as warnings), knip and dependency-cruiser, `npm run check` and `check:fast`, two `.claude/rules` files. `noUncheckedIndexedAccess` stays off: 80 errors in source and 245 in tests today. Both house checkers run `--warn-only` (43 and 50 errors, for briefs 09 to 11). The outcome note in [the brief](briefs/done/08-the-house-style-harness.md) has the rule counts and the deviations.

## [2026-11-11] done | Brief 11: the API in the house code structure

`api/src` follows the estate's code-structure skill: `server.ts` listens (close-with-grace, still exit 143 or 130 on a signal), `app.ts` builds, `config.ts` alone reads the environment with zod, the plugins (`errors`, `sse`, `auth`, `static`) are `fastify-plugin` wrapped, and each feature is a folder whose routes declare zod schemas through `@fastify/type-provider-zod`. check-structure went from 50 errors to 0 and runs strict. 20 commits, `6f6f946` to `722b990`; the [brief](briefs/done/11-the-api-in-the-code-structure.md) has the outcome note, [decisions-api.md](wiki/decisions-api.md) the decision.

**Found on the way.** The one error handler was set after the route plugins, so it covered none of them: a route's 500 sent its message and Fastify's 400 its own body, while the test passed on a route it added afterwards ([decisions-hardening.md](wiki/decisions-hardening.md)). A stream waiting on a slow feed held SIGTERM past close-with-grace's 10 s; the SSE plugin now ends open streams in `preClose`. On a real socket, `connectionTimeout` cuts a quiet stream and `requestTimeout` never cuts a reply, so each stream turns its socket timeout off ([sse.md](wiki/sse.md)).

**The reply comparison.** 172 requests, signed in, on a scratch database, upload store and output folder, captured before step 2 and after every step (timestamps, upload refs and latencies masked). At the end, 152 of the 171 baseline requests are byte-identical; the zip's file list, the upload files and every stream but the render's `done` event included. The rest changed on purpose:

- Fastify's own 400 (bad JSON, an empty JSON body): its four-field body became `{ error: "<its message>" }`.
- Four 500s stopped sending their message: `GET /api/articles?limit=abc` and `/api/posts?limit=abc` (`datatype mismatch`), `POST /api/posts/abc/publish` (`Post NaN not found`), and `POST /api/scrape` with `keywords: "tax"` (a TypeError). The two `limit=abc` and the `keywords` string are now 400s, `limit must be an integer` and `keywords must be a list of strings`; the publish one is `{ error: "Internal Server Error" }`.
- **Dropped field:** `render.outputDir` in `POST /api/posts/:id/publish`, a leak (a server path; the UI ignores the reply), kept dropped; and in the render stream's `done` event, where nothing has a schema, dropped by the handler (`80d83ca`). No other field was dropped by any response schema.
- Malformed input that was stored or ignored is now a 400: `PUT /api/settings` with a JSON array (was a no-op 200), `POST /api/sources` with `enabled: "yes"` (created the source; the capture's later source lists and `DELETE /api/sources/y` differ only by that source), `POST /api/posts` with `theme: 5` (created the post; the later post lists differ only by it), and a search with a number among its keywords (was stringified).
- `POST /api/reader/refresh` with `sourceId: 5`: a 200 stream holding one `error` event became a JSON 400 with the same message.
- One request was added after the search step, a search with string keywords, so the stream's `done` event stays covered.

Every 400 a handler sent before reads the same: each schema carries the handler's old message. The UI's request bodies (sources, the Reader, settings, post status, the editor's save) were checked against the schemas by reading. Owner questions on the board: whether `store.ts` applies when `core` is the data layer, and whether `accounts` and `readerSchedule` move to a `FeatureContext`.

## [2026-11-11] ui | brief 09, Base UI by the conventions: `Modal` (required title, Escape guard, initial focus, `dismissOnBackdrop`), `ConfirmDialog` on `AlertDialog` (no ✕, undismissable while loading), the toast in a `Toast.Portal` with errors that stay, `ChipRow` as a `RadioGroup` filter or a guarded `ToggleGroup` picker, a `Tabs` wrapper for the editor's narrow pane switcher; an eslint guard on the package root; tests in happy-dom and Chromium (985 pass). `check-base-ui` still reports only rule 5 (43), so it stays `--warn-only` until brief 10.

## [2026-11-12] done | The page that froze on a deleted post's link

Opening `/?post=<id>` for a deleted post froze the page. The editor's open-a-post effect listed `addToast` in its dependencies; showing the failure toast changes the toast manager, and with it `addToast`'s identity, so the effect ran again, fetched again, failed again and toasted again without end. It read through `addToastRef` already for saving; the open-a-post effect now does too. A 404 says "That post no longer exists." and the editor stays on a blank document. `EditorIsland.missing-post.test.tsx` mounts the editor on a missing post's link and expects exactly one fetch and that message; before the fix it never finished (the run hung). The loop is in logic, not layout, so width does not matter; it was not re-shot in a browser, because headless Chromium hangs on the unfixed page. Deploy: `node cli.ts newspapper server` from the vps-deploy checkout (no `deploy` phase; the image holds the web app).

## [2026-11-12] done | The two app-wide decorators are gone

`fastify.decorate("accounts", ...)`, `fastify.decorate("readerSchedule", ...)` and their `declare module 'fastify'` block left `api/src/app.ts`. The todo said the guard and the Reader's SSE route read them; they did not: the guard gets `accounts` as an option of the auth plugin, the SSE route never touched the schedule, and the schedule is only stopped in `onClose`. Only tests read them, which the code-structure skill's rule on test seams (Q56) forbids. So `accounts` stays an auth plugin option, the schedule is local to `buildApp`, and the `FeatureContext` the todo asked for was not built: it would have carried nothing a route reads ([decisions-api.md](wiki/decisions-api.md), [modules-api.md](wiki/modules-api.md)). Tests seed users and sessions through `testAccounts()` in `testing/ward.ts`, accounts opened on the same database file; `signInCookie` lost its `app` parameter. The two reader loop tests now watch timers and fetches instead of `schedule.active`.

**No reply changed.** 14 requests (health, the guard's 401, signed-in reads, the Reader's refresh stream with an unknown source, a bad body, the session route, a 404) captured on a scratch database before and after: byte-identical. **Real socket:** the built API (`--conditions=newspapper-built`, every setting pinned, a scratch folder with no `.env`) held the Reader's refresh stream, SIGTERM exited 143 in 0.1 s and the stream ended with the `error` event "The server is restarting", the same as brief 11. `npm run check` with `CI=1`: green, check-structure strict at 0 errors. Deploy (both todos): `node cli.ts newspapper server`, from the vps-deploy checkout; newspapper has no `deploy` phase, and the image holds the web app.

## [2026-11-12] decision | anime.js and Tailwind: the Tailwind half of the rejection no longer applies

The 2026-08-27 entry ("anime.js is the motion engine; Tailwind-bound kits are references only") rejected motion-primitives and smoothui partly because they need Tailwind, in a UI that was CSS Modules. The UI is Tailwind 4 now (the owner's call of 2026-11-09), so that half is gone; the choice stands on the other half (the kits need Motion, a second animation engine beside anime.js, and the UI has two authored motion moments). "Reimplement it in CSS Modules" now reads "on anime.js and the app's own tokens". Dated line added in [decisions-engineering.md](wiki/decisions-engineering.md); the Tailwind decision and the Light / Dark / System one are in the new [decisions-ui.md](wiki/decisions-ui.md).

## [2026-11-12] done | Brief 10: the UI to Tailwind

All 43 stylesheets (4,367 lines) are gone: `ui/src/styles/index.css` is the one stylesheet, Tailwind 4.3.5 over Base UI, a closed `@theme` of Newspapper's own token names, no Preflight, the root size on `body`, `cn()` (clsx + tailwind-merge told the custom names), `@custom-variant reader-narrow` for the Reader's 1099px stage and one named `.item-prose` block for the feed's foreign HTML. **Looks:** before and after screenshots (15 states, 1280 and 390 px, a frozen clock, a seeded scratch database) match pixel for pixel in light after four fixes found by the comparison: `inset-0` and `top-0` needed `--spacing-0` (a closed spacing scale had dropped them: modal backdrop, tissue corner and crop marks vanished), nav links needed `no-underline`, and `border-dashed` with no Preflight gives the other sides a 3px border (the inspector's hinge). Layout flips checked as thresholds: the Reader 1099 and 1100, the editor 1179 and 1181, the tray 768 and 769 (the accepted one-pixel edge). **Tests added:** the preview-parity test (canvas against the render, node for node, in light and dark; its control, a global `div { padding-top }`, fails), the galley's `data-testid` hooks (the wax test selects by them, and a wrong z-index fails five of its tests), the stylesheet test (no default scale, `--spacing-0`, no Preflight, the body size), `cn.test.ts`, `appearance.test.ts` (each choice, the inline script kept in step, the theme-colour meta), `appearance.chromium.test.ts` (light first visit under a dark browser, dark, System and a live change, reload with no flash, blocked storage) and `Sidebar.chromium.test.ts`. **Size:** CSS 61,868 to 52,745 bytes (11,052 to 10,396 gzipped), JS 206,694 to 217,228 gzipped (clsx and tailwind-merge about 9 kB of it, plus the appearance code), the proof sheet's leak into the production CSS 183 bytes (43 gzipped), `ui/dist` 15 files before and after. `check-base-ui` runs strict, `better-tailwindcss` errors on an unknown class or class order, and a `no-restricted-syntax` rule refuses a colour literal in a class. The previous `status.md` count of 43 is 0.


## [2026-11-13] decision | The owner approved the redesign direction "Contact sheet" (brief 12)

The owner approved the redesign direction "Contact sheet" on the estate redesign board, with every question on the board standing as proposed: the 9 px mono capitals retire for 12 px sentence-case Archivo labels, the blue grid paints under the stage only, one working slide over a contact strip replaces the column of every slide, and the phone's four places move to a bottom bar. The build follows, one commit per step, on `main`.

## [2026-11-13] done | Brief 12: the Contact sheet redesign

The chrome was redrawn as the Contact sheet, the direction the owner approved: tokens, a paper band with a phone bottom bar, one working slide over a 1:8 strip, card pages for Posts and the Reader, 12px sentence-case labels with icons, the grid under the stage only. Recorded in `wiki/design.md`, `wiki/design-components.md` and `wiki/decisions-ui.md` (four reopened lines kept as history). Added `e2e/` (Playwright 1.63.0, stubbed API) and `scripts/contrast.mjs` (30 pairs, 0 fail). `CI=1 npm run check` passed. Awaits a deploy (`server`); the README images are stale.

## [2026-11-19] done | Brief 13: ward-auth 1.1.0, linking asks for the password, a username can change

Vendored ward-auth 1.1.0 (from 0.3.1) in `api/vendor/ward` and `ui/vendor/ward`. Settings: a password field with Link and Unlink Ward, and a Username card (the rename route stays on; nothing in the app is keyed by the name). Look-alike names (`AIice` against `alice`) answer `username_taken`. Awaits a deploy (`server`).

## [2026-11-20] maintenance | The redesign's board page copied into the repo

The estate redesign board is a private canvas, so `design/estate-redesign/` now holds a copy of this app's page on it and the build behind it: the directions, the judges' and the controller's rulings, the critique, the token hand-off, the board's notes, the owner's decisions, the proposed screens (as HTML with renders, or as the board's own artboard sources), and today's shots from before the redesign. It is the design record of brief 12, which built it; its README says what each file is. Prettier and the Docker build skip the folder.

## [2026-11-24] todo | Brief 14: the image ships only the headless shell

The box's disk was 90% full after the 2026-11-23 rollout. This image's `/ms-playwright` holds the full Chromium (377 MB) beside the headless shell (260 MB) the renderer actually starts, and its production install carries the UI's packages. [Brief 14](briefs/done/14-the-image-ships-only-the-headless-shell.md) drops both, tries Playwright's shorter library list for the shell, and checks the slides stay pixel-identical. Not built.

## [2026-11-24] done | Brief 14: the image ships only the headless shell

`prod-deps` now installs `--only-shell chromium` and a production install scoped to `@newspapper/core` and `@newspapper/api`. `/ms-playwright` went from 669 MB to 276 MB (full Chromium gone), `COPY /app` from 106 MB to 79.2 MB, the image from 1331 MB to 911 MB. `install-deps chromium-headless-shell` gave the same 111 packages and a 318 MB layer, no saving, so `install-deps chromium` stays. A reference post with diacritics and emoji renders pixel-identical (0 AE on all three slides) with both lists. New page: [image.md](wiki/image.md). The deploy is `node cli.ts newspapper server`; the stack has no `deploy` phase, so the brief's own command was wrong.

## [2026-11-24] todo | Briefs 15 and 16 from the infra review of 2026-11-24

Filed from the estate's infra review. Brief 15: Chromium closes after 120 s with no render and on shutdown
(`closeBrowser` was exported but never called), so the 100-300 MB browser no longer stays for the life of the
container after the first Render. Brief 16: the `prod` stage starts with a prefix shared byte for byte with
ro-housing and gazette (pinned bookworm base, Playwright 1.60.0's headless shell and libraries), so the box keeps
one copy of about 580 MB of Chromium layers; it also pins the base and sets `MALLOC_ARENA_MAX=2`, and it carries
the check that the sharing works. Both ship with `node cli.ts newspapper server`.

## [2026-11-24] brief 15 | Chromium closes after 120 s with no render in use and on SIGTERM (`useBrowser` in core/src/render/browser.ts); local measure 523 MiB before vs 188 MiB after 3 idle minutes; Ready for deploy with `node cli.ts newspapper server`

## [2026-11-24] brief 16 | the Chromium layers are a prefix shared with ro-housing and gazette on node:24.22.1-bookworm-slim, build-time launch check, MALLOC_ARENA_MAX=2; layers shared with a different COPY, lost on a cache rebuild; slides pixel-identical; Ready for deploy with `node cli.ts newspapper server`

## [2026-12-01] todo | Brief 17: Find the AI tells in Newspapper's UI text

Filed from the owner's ask of 2026-12-01 to unslop the UIs, one research brief per project with an interface. It reads the UI text against the unslop skill's patterns, presents the findings in `wiki/ui-text.md`, and puts the proposed changes in a todo for the owner's go. No code changes. See [briefs/done/17-find-the-ai-tells-in-the-ui-text.md](briefs/done/17-find-the-ai-tells-in-the-ui-text.md).

## [2026-12-01] todo | Brief 17 widened to the look

The owner asked for the look as well as the words. The brief now also runs impeccable's detector over the UI source and reads the main screens against its product slop test; a change to an approved look is an Owner call. Its output moves to `wiki/ai-tells.md` and `todos/unslop-the-ui.md`. See [briefs/done/17-find-the-ai-tells-in-the-ui-text.md](briefs/done/17-find-the-ai-tells-in-the-ui-text.md).

## [2026-12-01] ingest | Brief 17 researched: AI tells in the UI text and look

Read every UI string and the markup's error messages against the unslop skill, and ran the impeccable detector over `ui/src` (6 hits, all the slide artwork's Inter). The words: 48 findings (30 Change, 3 Owner, 15 Keep), mostly 19 em dashes. The look: 19 judged (7 Change, 2 Owner, 10 Keep), mostly side stripes the detector cannot see. Written to [ai-tells](wiki/ai-tells.md); the Change rows wait in [the todo](todos/unslop-the-ui.md).

## [2026-12-02] todo | Briefs 18-25 from the owner's asks about a busy editor

The owner said the editor "looks pretty busy" and "to agglomerate", and asked for five things: less narrative text, slides side by side labelled 1/2 and 2/2 with no strip, drag-and-drop in a dedicated "library-styled" editor view with flex-style drops, a CLI that drafts a post with Claude for import, and the Post fields hidden with the title edited where it shows. Eight briefs, in run order: [18](briefs/done/18-the-editor-says-less.md) the editor's helper text and the markup's em dashes (it promotes the todo's editor rows), [19](briefs/done/19-every-slide-side-by-side-on-the-stage.md) every slide side by side (reopens the redesign's ask 3), [20](briefs/done/20-the-post-title-is-edited-where-it-shows.md) the title edited in the doc bar and the other fields behind Post details, [21](briefs/done/21-a-drop-on-a-blocks-side-splits-it-into-columns.md) side drops split into a `Row`, top and bottom drops stack, [22](briefs/done/22-drag-and-drop-moves-into-an-editor-view.md) drag and the palette move into a full-screen editor view in its own folder, [23](briefs/done/23-text-is-edited-in-place-in-the-editor-view.md) text edited in place there, [24](briefs/done/24-a-wzd-file-is-imported-from-the-posts-page.md) importing `.wzd` files, [25](briefs/done/25-a-cli-drafts-a-post-with-claude.md) the CLI over `claude -p` (revisits "No LLM in the product"). Found while writing them: the layout is already a flow tree, so there is nothing to migrate; `.wzd` is already the post's format, so the CLI writes no JSON; one `<title>` already feeds every place it shows, and no slide shows it unless it says `{title}`.

## [2026-12-02] done | Brief 18: the editor says less, and the markup's messages lose their dashes

The palette hint, the empty-selection sentence, the scale props' and image `src` hints are gone, the theme-token warning is one line and lost its stripe, and the Content hint is shortened. The 13 markup messages use full stops instead of em dashes. The todo's promoted rows were deleted; the Keep rows the owner's ask overrides are marked in [ai-tells](wiki/ai-tells.md). Shots in `corpus/verify/18/`.

## [2026-12-02] done | Brief 19: every slide sits side by side on the stage

The contact strip and the working slide are replaced by one snap row of every slide, labelled 1/3, with a three-dot menu per slide and an Add slide tile. Ask 3 of the 2026-11-13 redesign is reopened (design-components.md, the redesign README). The Fixed Scale Rule now covers the row.

## [2026-12-02] done | Brief 20: the post title is edited where it shows

The Post section left the inspector. The doc bar title renames the post in place (Enter or blur commits, Esc and an empty title restore) and a Post details popover holds Description, Keywords, Date, Caption and Hashtags. The starter's cover heading is `{title}`. The judges' ruling 2 of the redesign is overridden; see [decisions-authoring.md](wiki/decisions-authoring.md). Built in badd0c5; awaiting `node cli.ts newspapper server` with briefs 18 and 19.

## [2026-12-02] done | Brief 21: a drop on a block's side splits it into columns

A side drop wraps the block in a `Row`, a top or bottom drop on a `Row` cell wraps it in a `Stack`, and the other edges insert as before. A three-cell `Row` takes no side inserts, and a move tidies the propless `Row` or `Stack` it left. The rules are `dropZones`, `edgeAt` and `applyDrop`, with tests; see [decisions-authoring.md](wiki/decisions-authoring.md#a-drop-splits-along-the-flow). Built in cd7b11f and 7977c42; awaiting `node cli.ts newspapper server` with brief 22.

## [2026-12-03] done | Brief 22: drag and drop moves into a full-screen layout editor

A slide's menu (Edit layout) or a double-click on the stage opens a full-screen view with the palette, drop marks, a block toolbar (Duplicate, Delete) and slide stepping. The main stage now selects and opens, and nothing drags there. The code lives in `ui/src/components/layout-editor/`, behind two dependency-cruiser rules. Two of the controller's rulings: a cell moves within its own full `Row`, and drop zones re-measure on scroll during a drag ([decisions-ui.md](wiki/decisions-ui.md#drag-lives-in-the-editor-view), [decisions-authoring.md](wiki/decisions-authoring.md)). The Floor's Tab walk now waits out Base UI's focus-guard hand-off and fails when focus leaves a dialog. Built in 64cc72e, 51aee9d, dc6669c, 70ce0f1, 96afe1a, 04b1d14 and 71de74c; awaiting `node cli.ts newspapper server` with briefs 18 to 21. The [outcome note](briefs/done/22-drag-and-drop-moves-into-an-editor-view.md) has the checks.

## [2026-12-03] done | Brief 23: text is edited in place in the editor view, and a {title} heading edits the post title everywhere

A double-click on a text block in the layout editor, or on one on the main stage, which opens the view already editing, makes the words editable on the slide; Enter or leaving commits, Esc restores. A block that is just a `{field}` edits the post's field (a "Post title" mark shows the reach), mixed text edits its own source text with the tokens. The mode is `layout-editor/useTextEdit.ts` and `editor/preview/EditableText.tsx`. Built in 83f4736 and b7837d4; awaiting `node cli.ts newspapper server` with briefs 18 to 22. Filed [the retake todo](todos/retake-the-readme-images.md) for the README's editor images. The [outcome note](briefs/done/23-text-is-edited-in-place-in-the-editor-view.md) has the checks and the shots.

## [2026-12-03] done | Brief 24: a .wzd file is imported from the Posts page and opens in the editor

An Import .wzd button beside New post opens a file picker. `importWzd` (`ui/src/components/posts/importWzd.ts`) refuses a file over 256 KB, one that is not UTF-8 and one with no `<body>`, then formats the text and posts it with the Settings default theme; lint errors do not stop it. One file opens in the editor, several stay on Posts with an "Imported N posts." toast. Built in 7a72697; awaiting `node cli.ts newspapper server` with briefs 18 to 23. The [outcome note](briefs/done/24-a-wzd-file-is-imported-from-the-posts-page.md) has the checks and the shots.

## [2026-12-03] done | Brief 25: a local CLI drafts a post as a .wzd file with Claude

`npm run generate -- "<topic>"` (`cli/`, `@newspapper/cli`) checks `claude auth status`, then calls `claude -p` on the owner's Claude Code login in an empty temporary directory: the API key variables removed, every tool off, no session saved, `--safe-mode` for the owner's hooks, plugins and `CLAUDE.md`. It checks the reply with the wizard's `parse` and `lint`, asks again with the findings up to three times, and writes the formatted draft to `drafts/<date>-<slug>.wzd` (gitignored) for Import .wzd. The app still calls no model: "No LLM in the product" gained the owner's revisit of 2026-12-02 ([decisions.md](wiki/decisions.md#no-llm-in-the-product)). The runner is `cli/src/claude-print/`, with no newspapper imports, for the planned libraries repository. Page-cap moves: the superseded single-account decision to `decisions-accounts.md`, the proof-sheet paragraph to `chrome.md`. Built in a65967b, 21dad62, 5775ff1, 681b3d2 and aff89a4; Ready for test, nothing deploys. The [outcome note](briefs/done/25-a-cli-drafts-a-post-with-claude.md) has the checks and the deviations; [cli.md](wiki/cli.md) has the call and the docs it rests on.

## [2026-12-11] done | Brief 26: the rest of the UI loses its AI tells in words and look

The unslop todo's 17 word rows and 6 look rows, with the owner's "go with recommended" of 2026-12-09 on the five open calls: straight quotes in nine lines, a graphite toast with no stripe, a left-aligned empty state with no icon. Login, Settings and the image picker lose their left stripes for the alert icon; the Sources view uses `Icon` and the type tokens. Uploads' size message is one wording in api and core. Shots in `corpus/verify/26/`. Awaits `node cli.ts newspapper server`.

## [2026-12-11] done | Brief 27: dependency install scripts run only when approved

721370e. house-style 1.7.0: `npm ci` fails on an install script `package.json` has not reviewed. root: approved `better-sqlite3@12.10.0`; denied `@swc/core`, `core-js`, `esbuild`. See [the brief](briefs/done/27-house-style-1-7-0-install-scripts-run-only-when-approved.md).

## [2026-12-12] todo | Briefs 28 to 30 filed: indexed reads are checked

The owner asked for `noUncheckedIndexedAccess` on 2026-12-12. It finds about 410 places, so it goes in by workspace: [28](briefs/done/28-indexed-reads-are-checked-in-core.md), [29](briefs/done/29-indexed-reads-are-checked-in-the-api-and-the-cli.md), [30](briefs/done/30-indexed-reads-are-checked-in-the-ui-and-the-flag-moves-to-the-base.md); the last one moves the flag to the base and turns the assertion rule back on. The todo on the README images closes: they were retaken on 2026-12-07.

## [2026-12-12] todo | Task 31 filed: security updates: Chromium 160, Node 24.24.0, Debian 13 and the Reader's sanitizer

The owner asked for an audit of every dependency, not only npm's, with upgrades where there is a known fault, the end of support or a fix we need. Newspapper draws its slides with a Chromium twelve major versions behind, on a Node two security releases old and a Debian 12 that left regular support on 2026-07-11. [Task 31](briefs/done/31-security-updates-chromium-160-node-24-24-0-debian-13-and-the-readers-sanitizer.md) has the versions, the reasons and the checks. The new versions were only resolved in a copy of the lockfile; nothing was installed or changed here.

## [2026-12-12] todo | Task 32 filed: Node 26.15.0 and npm 11.21.3

The owner asked to move every repo to Node 26, and npm with it. [Task 32](briefs/done/32-node-26-15-0-and-npm-11-21-3-in-the-image-and-locally.md) has the files and the versions; it comes after Task 31. npm 11.21.3 comes with Node 26, and npm 12 waits for Node 27. In a trial run in a container, 18 web tests failed over Node's own `localStorage`; the brief has the cure. No code or version changed here.

## [2026-12-14] done | Brief 31: security updates: Chromium 160, Node 24.24.0, Debian 13 and the Reader's sanitizer

Playwright 1.66.0 (Chromium 148 to 160), `better-sqlite3` 13.2.0 (its install script denied: it ships its binding), DOMPurify 3.5.1, `@fastify/static` 10.1.10, happy-dom 21.0.4, house-style 1.9.0 (`eslint` 10.17.0, `typescript-eslint` 8.75.0), the docs site's overrides, and the image on `node:24.24.0-trixie-slim` with the `prod` stage's Playwright `RUN` byte for byte gazette's. `npm audit` went from 53 to 2 moderate: `typedoc` keeps `minimatch` 10, because the override to 11 broke the docs build; accepted in [dependencies.md](wiki/dependencies.md), with a todo for the way out. A reference post rendered before and after: three slides pixel-identical, one different only in an emoji's fallback glyph, no line wrapped elsewhere; the Reader's cleaned article was byte-identical. Built in 12f3bae, ccd5c29, f20df80 and 6c43060; awaits `node cli.ts newspapper server` with brief 32. The [outcome note](briefs/done/31-security-updates-chromium-160-node-24-24-0-debian-13-and-the-readers-sanitizer.md) has the checks.

## [2026-12-14] done | Brief 32: Node 26.15.0 and npm 11.21.3, in the image and locally

`.nvmrc` says 26.15.0, both `FROM` lines are `node:26.15.0-trixie-slim` (the `prod` prefix is byte for byte gazette's again), `engines` asks for Node >=26 and npm >=11.21.3, and `@types/node` is 26.6.12. Node 26's own `localStorage` hid happy-dom's and failed `appearance.test.ts`; `execArgv: ["--no-experimental-webstorage"]` in `vitest.config.ts` cures it. On Node 26: `npm ci`, `npm run gate` (1159 tests in 105 files, as before) and the docs build pass, and the reference post renders as brief 31's. Built in d131de0; awaits `node cli.ts newspapper server` with brief 31. The [outcome note](briefs/done/32-node-26-15-0-and-npm-11-21-3-in-the-image-and-locally.md) has the checks.

## [2026-12-15] todo | Task 33 filed: the docs site drops TypeDoc

Promoted from the todo of 2026-12-14. typedoc 0.28.20 run on minimatch 11.0.13 against this repo's settings failed the same day (`mini.matchOne is not a function`: its own glob calls it on every subfolder), no minimatch 10.x has the fixes, and nothing more widely used replaces it. Asked, the owner chose to drop typedoc and the `@newspapper/core` reference (rejected: waiting for a typedoc release). `npm audit` goes to 0. See [the brief](briefs/done/33-the-docs-site-drops-typedoc.md).

## [2026-12-15] done | Brief 33: the docs site drops TypeDoc

`typedoc` and the generated `@newspapper/core` reference are gone from the docs site, on the owner's call; the nested `minimatch` 10 left the lockfile and `npm audit` reports 0. The todo `typedoc-keeps-minimatch-10` was deleted. Tests unchanged (1159 in 105 files). Awaiting `node cli.ts newspapper-docs deploy`.

## [2026-12-15] done | Brief 28: indexed reads are checked in core

`noUncheckedIndexedAccess` is on in `core/tsconfig.json`: 34 places in the source guarded (no new `!` outside tests), 171 in tests asserted, one helper `typographyToken` for the typography scales. Behaviour unchanged; core's 619 tests pass. Awaiting `node cli.ts newspapper server` with 29 and 30.

## [2026-12-15] done | Brief 29: indexed reads are checked in the API, the CLI and the browser specs

`noUncheckedIndexedAccess` is on in the `api`, `cli` and `e2e` tsconfigs; three source places guarded, the rest are test assertions, no route changes. `npm run check` exits 0 with 1159 tests in 105 files, one run for 28 and 29. Left for brief 30: the UI (`ui/tsconfig.json`), then the flag moves to `tsconfig.base.json` and the assertion rule is back to `error`. Awaiting `node cli.ts newspapper server` with 28 and 30.

## [2026-12-16] done | Brief 30: indexed reads are checked in the UI, and the flag moves to the base

`noUncheckedIndexedAccess` is in `tsconfig.base.json` and out of the four workspace files; `docs` sets it in its own tsconfig, which doesn't extend the base. The UI's 129 errors (54 in source, 75 in tests) are fixed with guards in the source (no new `!` there) and `!` in tests; a missing slide or node is "nothing selected". `no-unnecessary-type-assertion` is back on: one assertion removed in `core/src/render/browser.test.ts`. The todo `the-rules-and-flags-left-lowered-for-now` is deleted. Walked by hand in Chromium (select, move a slide to first and last, delete the last, drag in the layout editor): console clean. `npm run gate` exits 0 with 1159 tests in 105 files, as before; the browser specs pass. Awaiting `node cli.ts newspapper server`, once for 28, 29 and 30.

## [2026-12-16] todo | The docs workspace is typechecked only by hand

Seen while building brief 30: nothing in `check` or `gate` runs the docs typecheck, so the flag brief 30 set in
`docs/tsconfig.json` is checked only by hand. Two small findings ride along in the todo, promoted to [Task 34](briefs/done/34-the-docs-workspace-joins-the-typecheck.md) and deleted when it was built.

## [2026-12-20] todo | Task 34 filed: the docs workspace joins the typecheck

Promoted from the todo of 2026-12-16 in the backlog grill of 2026-12-20. `npm run typecheck -w @newspapper/docs-site` exits 0 in about 2 s, so it goes at the end of the root `typecheck` and `check` runs it (rejected: `gate` only). The comment in `resolve.ts` goes by moving the per-declaration pass into its own function. `tsconfig.base.json` stays Newspapper's own file: the image copies only that one, and the vendored base would also bring ES2023 and NodeNext. See [the brief](briefs/done/34-the-docs-workspace-joins-the-typecheck.md).

## [2026-12-20] done | Task 34: the docs workspace joins the typecheck

The root `typecheck` ends with `npm run typecheck -w @newspapper/docs-site`, so `check`, `gate` and a plain `npm run typecheck` reach `docs/tsconfig.json` and its `noUncheckedIndexedAccess`; a planted indexed read in `docs/src/components/Diagram.tsx` failed it with TS2322, then was undone. `resolveTolerant`'s empty `catch` returns `resolvePerDeclaration(style, theme)`, so `resolve.ts` has no comment. `tsconfig.base.json` is unchanged; the "Types" bullet in [decisions-tooling.md](wiki/decisions-tooling.md) says why. `npm run gate` exits 0 (1159 tests), with Chromium 1243 standing in for the 1259 Playwright 1.66 wants (the cloud container couldn't download it). Nothing to deploy. The todo it came from is deleted. See [the brief](briefs/done/34-the-docs-workspace-joins-the-typecheck.md).

## [2026-12-21] done | Task 35: the sign-in words, the form and the origin check come from ward-auth 1.3.0

Vendored 1.3.0 into the API and the UI. `messages.ts` is the shared set under the name newspapper; the sign-in page uses `useSignInForm` with two new hints for an empty field; the API refuses a cross-origin write with a 403 in its own words. Deploy: `node cli.ts newspapper all`. See [the brief](briefs/done/35-the-sign-in-words-the-sign-in-form-and-the-origin-check-come-from-ward-1-3-0.md).

## [2026-12-21] done | Task 36: house-style 1.10.0, the vendored check and fast check

Synced house-style 1.10.0; `check` and `check:fast` call `vendor/house-style/bin/check.mjs` and `check-fast.mjs`, and the repo's two own copies are gone. The gate's steps are unchanged. See [the brief](briefs/done/36-house-style-1-10-0-the-vendored-check-and-fast-check.md).

## [2026-12-22] todo | Task 37 filed: a checked model of saving, rendering and publishing a post, and charts of the main flows

My-personal-skills read this repo for code whose steps can happen in more than one order. What qualifies: save, render, publish. The reading left five suspicions, none run yet. The brief also asks for `docs/user-flows.md` and takes house-style 1.11.0. See [the brief](briefs/done/37-a-checked-model-of-saving-rendering-and-publishing-a-post.md).

## [2026-12-22] todo | Tasks 38 to 41 filed: an improvements sweep

Agents read this repo on 2026-12-22 for faults, dead code and structure, and each finding was read again in the code
before it became a brief. Nothing was built.

- [Task 38](briefs/done/38-leaving-the-editor-saves-what-you-typed.md), Leaving the editor saves what you typed: the
  last moment of typing, and everything after a failed save, was lost.
- [Task 39](briefs/done/39-reader-text-shows-letters-not-codes.md), Reader text shows letters, not codes: "&icirc;n"
  showed as it is, and the keyword filter missed it.
- [Task 40](briefs/done/40-a-failed-load-keeps-the-list-you-see.md), A failed load keeps the list you see: posts
  looked unrendered, and lists looked empty, when the server didn't answer.
- [Task 41](briefs/done/41-a-field-does-not-zoom-the-page-on-an-iphone.md), A field does not zoom the page on an
  iPhone: fields were 14 px, and Safari zooms in below 16.

## [2026-12-22] done | Dependencies: Vite, parse5 and semver moved past their faults

From a dependency audit. `vite` 6.4.5 to 6.4.6 (GHSA-p4f5-76q4-ffq7, critical, the dev server). `parse5` 7.3.0 to 8.1.1 (GHSA-wp8c-jm64-5g84, docs build and tests), with a root override because `cheerio` and others still ask for 7; its `entities` goes from 6.0.1 to 9.0.0, and the override goes once they ask for 8. `semver` 6.3.1 to 6.3.2 (GHSA-rfgr-cjwv-66j6). `npm run check` passes (1161 tests), and the web and docs builds. No deploy of its own: it ships with the next one.

## [2026-12-22] done | Task 37: a checked model of saving, rendering and publishing, and charts of the main flows

The `verify-publish` skill holds two TLA+ models of the save queue, the render route and `publishPost`. The code breaks six rules: the five suspicions, and a save refused with a 401 that takes the page and its text along. Each is replayed on the real code as a test that is expected to fail, and the fixes are Tasks 42 to 47, all open: [42](briefs/done/42-publish-refuses-slides-with-an-older-text.md) first. `check:conventions` now fails when the modelled code changes. [The main flows](../docs/user-flows.md) are three charts. house-style is 1.11.0. No product code changed. See [the brief](briefs/done/37-a-checked-model-of-saving-rendering-and-publishing-a-post.md).

## [2026-12-22] todo | Tasks 48 to 55 filed: a deeper improvements sweep

An agent read this repo and ran it on made-up data, and each finding was checked again in the code before it became a
brief. Nothing was built.

- [Task 48](briefs/done/48-a-post-that-did-not-open-is-not-a-new-post.md), A post that didn't open is not a new post:
  when a post can't be loaded, the editor says so and offers to try again, and no longer opens a new post in its
  place.
- [Task 49](briefs/done/49-a-deleted-source-stays-deleted.md), A deleted source stays deleted: the list of first
  sources is read only by a database that never had a sources table.
- [Task 50](briefs/done/50-the-lists-show-everything-you-kept.md), The lists show everything you kept: Posts, the
  library and the image picker load more, a note survives in a big library, and their search knows "ș" from "Ș".
- [Task 51](briefs/done/51-a-slide-says-when-its-text-does-not-fit.md), A slide says when its text doesn't fit: a long
  word wraps on a slide, and the preview marks a slide whose text runs off the bottom.
- [Task 52](briefs/done/52-a-render-takes-any-date-and-says-why-it-failed.md), A render takes any date and says why it
  failed: a date like 22/12/2026 renders, and a failed render or search shows a sentence.
- [Task 53](briefs/done/53-a-render-needs-all-of-its-pictures.md), A render needs all of its pictures: a slide whose
  picture isn't uploaded stops the render with its name, and a web address as a picture is an error in the editor.
- [Task 54](briefs/done/54-a-new-feed-is-added-once-and-read-at-once.md), A new feed is added once and read at once: a
  feed that is already there is named, ids keep their letters, and a new feed's items show as soon as it is added.
- [Task 55](briefs/done/55-an-old-item-does-not-come-back-unread.md), An old item doesn't come back unread: the Reader
  keeps an item for as long as its feed lists it, so a purged item is no longer stored again as new.

Tasks 38, 39 and 41 were extended the same day: "Sign out" saves first, titles lose their codes too and the text is read
in one pass, and the markup editor's two layers change size together.

Task 49 also takes three empty database files out of `api/data/`. They had been in git since 2026-06-10.

## [2026-12-22] done | Task 49: a deleted source stays deleted

The first sources in `data/sources.json` are inserted only into a new database or one older than version 3, so a deploy with a new step no longer puts back the ones you deleted. Those an earlier step brought back stay until you delete them. Three empty database files left git, and `.gitignore` covers database files. Awaits `node cli.ts newspapper server`. See [the brief](briefs/done/49-a-deleted-source-stays-deleted.md).

## [2026-12-22] done | Task 42: Publish refuses slides with an older text

A render remembers the text it was made from (`renders.source_hash`, schema 7). When the post was edited since, its card says "Edited since the render" and Publish is off, and the server refuses it with a 409, also when the edit is saved while the slides are made smaller. A render from before this step counts as older. Awaits `node cli.ts newspapper all`. See [the brief](briefs/done/42-publish-refuses-slides-with-an-older-text.md).

## [2026-12-22] done | Task 44: a post that was written once exists once

The editor names a new post with a UUID before it sends it (`posts.client_key`, schema 8). When the answer to the first save is lost, the next save writes into the post that is there, with the newest text. Import .wzd sends no key. The renders, publish and export routes have a wiki page of their own, [api-renders.md](wiki/api-renders.md). Awaits `node cli.ts newspapper all`. See [the brief](briefs/done/44-a-post-that-was-written-once-exists-once.md).

## [2026-12-22] maintenance | after the review of 42 and 44: the status route only takes "draft", so only Publish publishes (it checks the slides); the save queue makes its key at a first save, so a post that exists opens without crypto.randomUUID

## [2026-12-22] done | brief 43: a save refused by a closed session stays in the editor and says "Signed out, not saved", with a link to sign in in a new tab

## [2026-12-22] done | brief 45: a failed save is tried again after 5 s, doubling up to a minute, and at once when the browser is online or the tab is looked at; a refused text is not

## [2026-12-22] done | Task 38: leaving the editor saves what you typed

A link, the browser's Back and "Sign out" wait for the save and then go on. When it fails, or takes over five seconds, a dialog asks: Stay, or Leave without saving. Closing the tab with something unsaved brings up the browser's own question, and a hidden page saves at once. `verify-publish` has a seventh rule, `ALeftTextIsStored`. Awaits `node cli.ts newspapper all`. See [the brief](briefs/done/38-leaving-the-editor-saves-what-you-typed.md).

## [2026-12-22] done | brief 48: a post that didn't open shows why and offers "Try again", and no longer becomes a new post

## [2026-12-22] done | brief 46: renders of one post take turns, so the newest render has the newest text

## [2026-12-22] done | brief 47: a publish encodes every slide before it writes any, so a second or half-done publish does not soften a slide again

## [2026-12-23] done | brief 40: a failed load of the posts, renders, sources or library keeps what is shown and says why in the corner; a failed first load offers "Try again". A toast no longer changes `addToast`, so a failed load stops reloading itself

## [2026-12-23] done | brief 41: below 860px every field, the markup editor included, is 16px (`--text-input-phone`), so an iPhone does not zoom the page

## [2026-12-23] done | brief 39: feed text and titles show letters, not character codes; schema v9 computes the stored feed text and titles again and decodes saved articles once. "Sign out" in Settings says when it fails

## [2026-12-23] done | brief 50: Posts, the library and the image picker have "Load more" to the last row, "Edit note" shows the note of any saved article, the searches know capitals with a mark and take `%` and `_` as plain characters, and only the answer to the newest question is shown

"Edit note" on an article past the newest 100 opened an empty box, and what was typed there replaced the note. Awaits `node cli.ts newspapper all`: the page needs the new `GET /api/articles/:id`. See [the brief](briefs/done/50-the-lists-show-everything-you-kept.md).

## [2026-12-23] done | brief 51: a long word or address goes on to the next line on a slide and in the Reader's titles, and the preview says "Text cut off" on a slide whose text runs off the bottom, with the count in its bar

The samples render the same pixels as before in the three slide themes. Awaits `node cli.ts newspapper all`. See [the brief](briefs/done/51-a-slide-says-when-its-text-does-not-fit.md).

## [2026-12-23] todo | Tasks 56 to 60 filed: from the owner's answers and the build of task 50

The owner answered the open questions the same day, and the build of task 50 left three notes. Each point was read
again in the code, and the search's speed was measured. Nothing was built.

- [Task 56](briefs/done/56-a-search-finds-letters-with-and-without-marks.md), A search finds "știri" when you type
  "stiri": searches take no notice of the marks on letters, a library search with no result says "Nothing matches",
  and Posts has a chip for every keyword.
- [Task 57](briefs/done/57-a-note-already-in-the-library-stays.md), A note already in the library stays: an item
  saved elsewhere meanwhile opens as "Edit note", and a typed note goes under the stored one.
- [Task 58](briefs/done/58-deleting-in-the-editor-offers-undo.md), Deleting in the editor offers Undo: a toast with
  "Undo" for 8 seconds after a slide or a block is deleted.
- [Task 59](briefs/done/59-a-new-render-removes-the-older-ones.md), A new render removes the older ones: the newest,
  the published one and one in use stay.
- [Task 60](briefs/done/60-an-old-tab-does-not-replace-a-newer-text.md), An old tab doesn't replace a newer text:
  a save made from an old copy is refused, and the person chooses which text stays. It waits for the owner's yes to
  its drawing.

Build order: 52 and 53 before 59, and 58 before 60.

## [2026-12-23] done | A render takes any date and says why it failed (brief 52)

[Brief 52](briefs/done/52-a-render-takes-any-date-and-says-why-it-failed.md): the render's folder name is made from
the post's date, `sse()` rejects with a sentence, also when a stream stops early, and the render route sends its own
sentences only. See [sse.md](wiki/sse.md).

## [2026-12-23] done | A render needs all of its pictures (brief 53)

[Brief 53](briefs/done/53-a-render-needs-all-of-its-pictures.md): the linter refuses a `src` that can't be an
upload's name, the preview draws only uploads, and the render route names the pictures that aren't here before the
first slide. See [markup.md](wiki/markup.md).

## [2026-12-23] done | A new feed is added once and read at once (brief 54)

[Brief 54](briefs/done/54-a-new-feed-is-added-once-and-read-at-once.md): a taken feed address answers 409 with the
feed's name, ids keep the Romanian letters and take no `/`, `?` or `#`, and a saved feed is refreshed alone, after a
running refresh that didn't list it. See [api-reader.md](wiki/api-reader.md).

## [2026-12-23] done | An old item doesn't come back unread (brief 55)

[Brief 55](briefs/done/55-an-old-item-does-not-come-back-unread.md): schema v10 gives `feed_items` a `listed` column,
each refresh that got entries sets it, and the purge deletes only items their feed no longer lists. See
[data-reader.md](wiki/data-reader.md).

## [2026-12-23] done | A search finds letters with and without marks (brief 56)

[Brief 56](briefs/done/56-a-search-finds-letters-with-and-without-marks.md): Posts, the library, the Reader's filter and the keyword Search compare through `foldText`, so `stiri` and `știri` are one word. `GET /api/keywords` gives Posts a chip for every keyword, and a search with no result says Nothing matches. See [api.md](wiki/api.md).

## [2026-12-23] done | A note already in the library stays (brief 57)

[Brief 57](briefs/done/57-a-note-already-in-the-library-stays.md): Save to library asks for the item again first, and a save that answers with another note puts the typed text under it in the form instead of replacing it. See [api-reader.md](wiki/api-reader.md).

## [2026-12-23] done | Deleting in the editor offers Undo (brief 58)

[Brief 58](briefs/done/58-deleting-in-the-editor-offers-undo.md): "Slide deleted" and "Block deleted" toasts carry Undo for 8 seconds, from the slide menu, the inspector and the layout view; the offer ends with the next change of the text. See [decisions-ui.md](wiki/decisions-ui.md).

## [2026-12-23] fix | A note typed just before another item is opened is kept

The controller's review of brief 57: when the save answered with another note and another item was open by then, the typed note was dropped with a toast. Now the Reader stores both, the typed one under the stored one; only if that fails does the toast say it wasn't added. A late answer no longer closes a note form that was opened in the other item. `foldText` matches non-ASCII letters with `\P{ASCII}`, so its lint suppression is gone. See [api-reader.md](wiki/api-reader.md).

## [2026-12-23] todo | Task 61 filed: an item goes thirty days after its feed dropped it

From the build of task 55, which tried it: the 30 days count from the day an item was stored, so one answer with half of
a feed's entries deletes read items that are older than that, and the whole feed brings them back unread a day later.
[Task 61](briefs/done/61-an-item-goes-thirty-days-after-its-feed-dropped-it.md) counts the days from the drop
(`unlisted_at`, a database step to version 11). The code was read again. Nothing was built.

## [2026-12-23] fix | The browser specs load the page again

Since brief 53 the specs in `e2e/` saw an empty page: the stub answered every address with `/uploads/` in it, and the page's own module `core/src/uploads/ref.ts` is one when Vite serves it. `counts.spec.ts` failed with 0 items. The stub's pattern now starts at the address's path, and `counts` and `floor` pass, 52 of 52. The specs are in no gate, so nothing said so: run them after a change to what the page imports.

## [2026-12-23] unblocked | Task 60: the owner's yes to the drawing, free to build

The owner answered on 2026-12-23: yes to the drawing as drawn, with "Load the newer text" as the filled button and
"Not saved, waiting for you" as the save status.

- [Task 60](briefs/done/60-an-old-tab-does-not-replace-a-newer-text.md): an old tab doesn't replace a newer text. The
  pictures and their README are in `design/60-an-old-tab-does-not-replace-a-newer-text/`, and the task names the
  drawing. Task 58, which it depends on, is built.

Moved from `blocked/` to `todo/`.

## [2026-12-23] done | A new render removes the older ones (brief 59)

[Brief 59](briefs/done/59-a-new-render-removes-the-older-ones.md): when a render has ended, the post's older renders go,
folder and row. The newest, the published one and one that Publish or Export ZIP is using stay. The checked model got the
removal and the rule `ThePublishedSlidesExist` first: it breaks when a render in use may go, and when the newest smaller
render is taken for the published one. See [api-renders.md](wiki/api-renders.md#render-sse).

## [2026-12-23] todo | A deleted post leaves its renders on disk

Left by the build of brief 59 and read again: deleting a post removes its rows and leaves its render folders, which
nothing names afterwards. See [the todo](briefs/done/63-a-deleted-draft-takes-its-slides-with-it.md).

## [2026-12-24] done | An old window asks before it replaces a newer text (brief 60)

[Brief 60](briefs/done/60-an-old-tab-does-not-replace-a-newer-text.md): every full post carries a `version`, the hash of
its theme and text, and a save says which one it began from. On another version nothing is stored, the answer is 409 with
the post, and the editor asks: "Load the newer text", with Undo, or "Keep mine". A save whose answer was lost asks nobody.
The checked model got the two rules first and found a second way to lose a text: the repeat of a first save. See
[decisions-ui.md](wiki/decisions-ui.md#an-old-window-asks-before-it-replaces-a-newer-text).

## [2026-12-24] done | An item goes thirty days after its feed dropped it (brief 61)

[Brief 61](briefs/done/61-an-item-goes-thirty-days-after-its-feed-dropped-it.md): `feed_items.unlisted_at` has the refresh
that found an item gone from its feed, and the purge counts its days from there, where it counted from the day the item
was stored. Of 60 read items, one answer with half of them deletes none now; it deleted ten, which came back unread.
Schema version 11 gives the items that are not listed the day they were stored. What the code before it does on that
database is in [migrations.md](wiki/migrations.md). See [data-reader.md](wiki/data-reader.md#feed_items).

## [2026-12-24] todo | The raw HTML parser is one patch behind

`hast-util-raw` 9.1.0 beside the forced `parse5` 8 drops the text that ends a raw HTML block; no page has one today.
[Todo](briefs/done/65-the-raw-html-parser-moves-to-9-2-2.md).

## [2026-12-24] todo | Task 62 filed: the docs build takes `domutils` 4.1 through a small layer of our own

Six advisories name `domutils` up to 4.0.2 and no package above it takes the fix. The owner chose to replace it. A
29-line layer over the fixed 4.1.2, tried in copies of two docs builds, leaves both audits clean and every built file
the same. [Task 62](briefs/done/62-the-docs-build-takes-domutils-through-a-layer-of-our-own.md).

## [2026-12-24] done | The docs build takes `domutils` 4.1 through a small package of our own (brief 62)

[Brief 62](briefs/done/62-the-docs-build-takes-domutils-through-a-layer-of-our-own.md): `vendor/domutils-compat/` stands
in for `domutils` over the fixed 4.1.2. Both audits go from 33 high to 0, `npm ls domutils` has every user on the folder,
and the 109 built files of the docs site are the same byte for byte. The Dockerfile copies the folder before its
`npm ci`. The reason, the two steps and the day it goes are in
[decisions-hardening.md](wiki/decisions-hardening.md#the-docs-build-takes-domutils-41-through-a-package-of-our-own).

## [2026-12-24] todo | Tasks 63 to 65 filed: the open todos become briefs

The owner had the Backlog's open todos read on 2026-12-24 and asked for every item to be built, with two rules: stored
data stays as it is, and a person sees no difference without an approved drawing. Each item was checked again in the
code before it became a brief. Nothing was built.

- [Task 63](briefs/done/63-a-deleted-draft-takes-its-slides-with-it.md), A deleted draft takes its slides with it:
  deleting a draft removes its own render folders too, and a published post is deleted as before.
- [Task 64](briefs/done/64-the-guide-says-which-renders-stay.md), The guide says which renders stay: the guide says
  that a new render removes the older ones and what a deleted post leaves.
- [Task 65](briefs/done/65-the-raw-html-parser-moves-to-9-2-2.md), The raw HTML parser moves to 9.2.2: hast-util-raw
  moves to 9.2.2, which reads raw HTML with the forced parse5 8.

## [2026-12-25] done | A deleted draft takes its slides with it (brief 63)

[Brief 63](briefs/done/63-a-deleted-draft-takes-its-slides-with-it.md): deleting a draft removes the folders of its
renders, after its row and through the check of brief 59. A published post's folders stay, and so do the folders that
posts left behind before this. A folder that Publish or Export is using goes when that ends, and a render whose post is
gone removes its own. A folder that a running render has made is never taken from it, which the older removal could do
too. See [api-renders.md](wiki/api-renders.md#a-deleted-draft-takes-its-slides-with-it).

## [2026-12-25] done | The guide says which renders stay (brief 64)

[Brief 64](briefs/done/64-the-guide-says-which-renders-stay.md): `docs/making-a-post.md` says that a new render removes
the older ones of its post, that Export ZIP keeps a set of slides, and what deleting a draft or a published post leaves.
The guide isn't a page of the docs site; it is read in the repo.

## [2026-12-25] done | The raw HTML parser moves to 9.2.2 (brief 65)

[Brief 65](briefs/done/65-the-raw-html-parser-moves-to-9-2-2.md): `hast-util-raw` 9.1.0 to 9.2.2, one package in the
lockfile. The docs site keeps the text that ends a block of raw HTML, which 9.1.0 dropped beside the forced `parse5` 8.
The built pages differ only in empty lines in front of tables and look the same.

## [2026-12-25] maintenance | ward-auth 1.4.0; the guard reads the matched route

`api/vendor/ward/` and `ui/vendor/ward/` hold ward-auth 1.4.0, byte for byte the libraries repository's copy. The guard
asks `isGuardedPath` about the path the library hands it: the matched route's pattern, or the address without its query
when no route matched. The same routes are open and closed as before ([api.md](wiki/api.md)). A session answer that
isn't JSON, such as a proxy's own page, counts as an error: the sign-in page and Settings say so. It deploys with the
next change.

## [2026-12-25] maintenance | The log has each request's path, without its query

A request's line has its method, path, host, caller, status and time. The query stays out, and with it the words of a
search in the library, the posts and the Reader, and the one-time code of the way back from Ward. The line for a refused
write from another origin has the path too ([api.md](wiki/api.md)). It deploys with the next API change.

## [2026-12-27] todo | Task 66 filed: the open todos become briefs

The owner had the Backlog's open todos read on 2026-12-27 and asked for every item to be built, with two rules: stored
data stays as it is, and a person sees no difference without an approved drawing. Each item was checked again in the
code before it became a brief. Nothing was built.

- [Task 66](briefs/done/66-a-render-that-cannot-be-written-leaves-no-folder.md), A render that can't be written leaves
  no folder: a render whose files can't be written removes its folder and still says why it failed.

## [2026-12-28] done | A render that can't be written leaves no folder (brief 66)

[Brief 66](briefs/done/66-a-render-that-cannot-be-written-leaves-no-folder.md): when a render's files can't be written,
for example on a full disk, the folder it made is removed. The writing ends first, so nothing lands in the folder while
it goes, and the server's log has the disk's own error. What the person sees is the same sentence as before. Folders
that earlier failures left stay where they are. See [data.md](wiki/data.md#output-directory).

## [2026-12-31] maintenance | mise.toml beside .nvmrc

`mise.toml` names Node 26.15.0 beside `.nvmrc`, because mise doesn't read that file by itself. `mise install` and
`nvm install` now give the same Node, and a change of the version changes both files.
