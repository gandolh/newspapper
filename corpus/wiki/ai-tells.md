---
summary: What an unslop pass would change in Newspapper's UI text and look, researched 2026-12-01 (brief 17, nothing changed). The words are nearly clean of AI vocabulary (48 findings: 30 Change, 3 Owner, 15 Keep; the one real tell is 19 em dashes, 13 of them in the markup's own error messages). The look has 6 detector hits, all the slide artwork's Inter (Keep), and 19 judged findings (7 Change, 2 Owner, 10 Keep), mostly 2 px side stripes the detector can't see. The Change rows wait in the todo for the owner's go.
updated: 2026-12-01
---

# AI tells in Newspapper's text and look

Research for [brief 17](../briefs/done/17-find-the-ai-tells-in-the-ui-text.md). Nothing outside `corpus/` changed. The 37
Change findings are in [the todo](../todos/unslop-the-ui.md), which waits for the owner's go. Quoted strings below are
copied from the source as of 2026-12-01, so they keep its curly quotes.

## Summary

| Part | Measure | Count |
|---|---|---|
| Words | Strings read (an AST pass lists every string literal, template literal and JSX text run, each ternary branch once; class names, selectors, SQL and keys filtered out) | 520 in 48 UI files; about 170 message lines in 59 `core/` and `api/` files |
| Words | Findings | 48: 30 Change, 3 Owner, 15 Keep |
| Words | Change, by pattern (a row can carry two) | 13 (em dash): 19. 14 (colon connector): 4. 11 (one thing, two names): 5. 25, 27 (vague, no cause): 2. 29 (passive): 2. Exclamation mark: 1 |
| Look | Files given to the detector | 123: 63 `.tsx`, 58 `.ts`, 1 `.css`, 1 `.html` (38 are tests) |
| Look | Detector hits, by rule | 6: `overused-font` 6 (all Inter, `ui/src/styles/index.css`), the same with `--no-config` |
| Look | Judged findings | 19: 7 Change, 2 Owner, 10 Keep |

There is almost no AI vocabulary, no exclamation mark outside one `copied!`, no emoji and no chatbot phrasing: the
app was written by hand and its sentences name a cause and a next step. The slop is mechanical. Em dashes cluster in
the parser's and linter's messages (13 of the 19) and the rest are in tab titles, one dialog and blank table cells. The
look follows the approved board; what is left sits in screens the board never drew (Login, Settings, Sources, the image
picker), where a 2 px coloured left stripe marks every message. The detector reads Tailwind class lists and saw none
of them.

## What was searched

- **Words.** `ui/src/`, `ui/index.html`, `core/src/` (the `wizard/` messages, `uploads/`, `scrape/`, `render/`,
  `storage/`), `api/src/features/` and `api/src/plugins/`. Server text counts because `ui/src/lib/api.ts` puts
  `payload.error` into the toast or the field. The web has no manifest and no meta description (`ui/index.html` has a
  title, `theme-color` and `robots`). Left out: tests, comments, log lines, SQL, `WZD_RULES` in
  `core/src/wizard/diagnostics.ts` (no UI reader found), `ui/src/proof/` and `ui/src/components/KitchenSinkIsland.tsx`
  (the proof sheet is served by the dev server only, `ui/vite.config.ts`), and data a person fills: the starter post
  (`ui/src/components/editor/starter.ts`), the component defaults in `edits.ts` and `core/src/wizard/samples.ts`.
- **Greps.** `—`, `–`, `…`, `“ ” ‘ ’`, `!` inside strings, the HTML entities for them (none in the sources), emoji
  ranges over `ui/src`, `ui/index.html`, `core/src` and `api/src`, the AI vocabulary (the skill's pattern 7 and 31 lists
  plus the brief's words), and the UI phrases (`Oops`, `Whoops`, `Uh oh`, `Successfully`, `Something went wrong`,
  `Please `, `Welcome to`, `Get started`, `Let's`, `Click here`). Only `Something went wrong` matched (once), no
  vocabulary matched, the only emoji-range hits are a circled-i glyph and two `✖`/`→` marks in a startup log
  (`api/src/config.ts:49`, not UI text). Title case: only the dev-only `Kitchen Sink`. Then every string was read in
  the AST list, and the code around each finding.
- **Look.** On 2026-12-01, from the repo root:
  `node <run folder>/impeccable/scripts/detect.mjs --json ui/src ui/index.html`. Stderr was empty, so it did not run
  degraded. Again with `--no-config --no-design-system --no-inline-ignores`: the same 6 hits. The repo has no
  `.impeccable` config; the root `DESIGN.md` is a pointer stub to the corpus pages. All 123 files are of kinds the
  detector scans; the repo has no PHP. The JSON stayed in the session scratchpad. By hand: `border-l-`/`border-r-`
  greps, gradients, shadows, `animate-`, `uppercase`, emoji, the components of every screen, the approved design in
  `design/estate-redesign/` (README, board notes, the controller's rulings, the critique, the twins), and
  [design-components](design-components.md).
- **Approved design.** Drawn: Editor, Inspector, Posts, the Reader's rail, list and reading pane, and the direction
  sheet's states. Not drawn: Login, Settings and Account, Search, Library, Sources, the dialogs, the image picker, the
  Reader's empty and error states except the ones named in the board notes.
- **Left out.** Rendered checks (contrast at real sizes, overflow, motion) need a running app; the post artwork's
  renderer in `core/src/render/`.

## The words, before and after

All 30 Change rows are in the todo. The ones that show each pattern best:

| File and line | Today | Proposed | Pattern |
|---|---|---|---|
| `ui/src/layouts/App.tsx:16` | ``` `${title} — newspapper` ``` | ``` `${title} · newspapper` ``` | 13 |
| `ui/src/components/posts/PostsIsland.tsx:426` | `... does not post anywhere — it is the record that you are done.` | `Publishing marks “…” as published and re-encodes its slides at publish quality. It is never automatic and posts nothing anywhere. It only records that you are done.` | 13, 29 |
| `core/src/wizard/parse.ts:310` | ``` `\`<${name}>\` is never closed — add \`</${name}>\`.` ``` | ``` `\`<${name}>\` is never closed. Add \`</${name}>\`.` ``` | 13 |
| `ui/src/components/reader/views/SourcesPanel.tsx:429` | `—` in the category cell | `Uncategorized` (the name the Reader's rail and the field hint at line 228 use) | 13, 11 |
| `ui/src/components/auth/messages.ts:59` | `"Something went wrong. Try again."` | `"That did not work and the server gave no reason. Try again."` | 25, 27 |
| `ui/src/components/auth/messages.ts:57` | `"Confirm with Ward first: it is more than ten minutes since you signed in with it."` | `"Confirm with Ward first. It is more than ten minutes since you signed in with it."` | 14 |
| `ui/src/components/ErrorBoundary.tsx:32` | ``` `Something in it could not be shown: ${error.message}. ...` ``` | ``` `${error.message}. Your saved posts are untouched.` ``` (the title says "This page hit an error") | 29, 14 |
| `ui/src/components/reader/views/SourcesPanel.tsx:105` | `copied!` | `copied` | exclamation |
| `ui/src/components/reader/views/SourcesPanel.tsx:486` | ``` `Remove "${deleteTarget?.name}"? This won't affect already-scraped articles.` ``` (the dialog says "Delete source?") | ``` `Delete "${deleteTarget?.name}"? This won't affect articles you already saved.` ``` | 11 |
| `ui/src/components/ApiHealthDot.tsx:30` | tooltip `"API offline" : "API online"` beside the visible `"API down" : "API up"` | `"API down" : "API up"` in both | 11 |
| `core/src/uploads/index.ts:144` | ``` `That file is ${data.length} bytes; the limit is ${MAX_UPLOAD_BYTES} (10 MB).` ``` and a second wording at `api/src/features/uploads/routes.ts:111` | one wording for both | 11 |

Why:

- **Em dashes.** 19 Change rows: 2 tab titles, 1 dialog, 3 blank cells, 13 wizard and upload messages. The messages
  reach the editor's findings list (`ui/src/components/editor/SourcePane.tsx:294` shows `d.message`) and the
  inspector (`spec.description`, `InspectorPane.tsx:205`). The skill allows no dash, so a full stop and a capital
  replace it. The tab title takes the middle dot the estate's other apps use.
- **A blank cell is a name.** The category column shows a dash where the rail says "Uncategorized".
- **Two names.** One dialog says "Delete article?" and its message says "Remove"; the glossary calls a kept item an
  Article, never "scraped".

### Keep (15), each with its reason

| Where | What | Reason |
|---|---|---|
| `ui/src/components/Sidebar.tsx:27,30` | `newspapper`, `paste-up board` | The wordmark and tagline the board draws, a proper name |
| `ui/src/components/posts/PostsIsland.tsx:196,253-256` | `Everything you have written. Open one...`, `No posts yet`, `Nothing matches`, `Not set`, `Not rendered` | Word for word on the Posts twins |
| `ui/src/components/editor/` (`Sets clean`, `Compiles`, `Saved`, `Last good set`) | State words | Drawn on the editor twins and the direction sheet |
| `InspectorPane.tsx:147,172,175`, `PalettePane.tsx:154` | The Post note, `Nothing selected`, `Click a node...`, `Drag into a slot...` | Drawn word for word. Overridden 2026-12-02 by the owner's "make it less narative": `Click a node...` and `Drag into a slot...` are gone (brief 18), the Post note goes with brief 20, `Nothing selected` stays |
| `ui/src/components/reader/ReadingPane.tsx:72-75`, `ItemList.tsx:91` | `Nothing open`, `Pick an item...`, `Mark all read`, `Unread`, `All`, `Keyboard shortcuts` | Drawn word for word |
| `ui/src/components/auth/messages.ts` (the other 24) | Sign-in and account messages | Each names the cause and the next step |
| `ui/src/components/reader/ReaderIsland.tsx:474-497,555-557` | The Reader's empty states | Plain, each with a next step |
| `SourcesPanel.tsx:137-143` | `Name is required`, `RSS URL is required`... | Field errors that say what to fix |
| `ui/src/components/reader/format.ts:41` | ``` `“${text}” — ${item.title}, ...` ``` | Text the app puts on the clipboard, not a screen; `format.test.ts:13,18` assert it |
| `core/src/wizard/lint.ts`, `parse.ts` (the rest) | The markup's other messages | Each says what is wrong and what to write; the tag names are syntax |
| `api/src/features/*/schemas.ts` | `limit must be an integer`... | Validation text the page never sends; plain |
| `ui/src/components/ui/Toast.tsx:60-62` | `Done`, `Failed`, `Note` | One word per state; `Failed` is drawn |
| Labels and buttons | Title-case grep | No title case outside `Kitchen Sink` (dev only) and acronyms (`Export ZIP`, drawn) |
| `ReadingPane.tsx:91` | `Open original ↗` | A text arrow after a link label is the usual external-link mark, not an emoji |
| Data a person fills | Starter post, component defaults, samples | Content, not UI text |

## The look, before and after

Detector: 6 hits, one rule, one finding. `overused-font` at `ui/src/styles/index.css:64,71,78,85,92,99` is the six Inter
`@font-face` blocks behind `--font-slide`, the slide artwork's face. Keep: the critique's `overused-font` ruling (the
artwork is out of scope, and the controller's ruling 0 says the artwork keeps today's look).

| File and line | What is there | Verdict | Rule or test point |
|---|---|---|---|
| `ui/src/components/auth/LoginIsland.tsx:42,48,56`, `ImagePicker.tsx:88`, `settingsLooks.ts:8,9`, `PreviewPane.tsx:58` | `border-l-2` stripes on every message (7 class strings) | Change (4 rows) | Side stripe |
| `SourcesPanel.tsx:67` | `error{error ? " ⓘ" : ""}` | Change: `Icon name="info"` | Glyph as icon |
| `SourcesPanel.tsx:386` | `+ Add source` typed plus; New post uses `<Icon name="plus" />` | Change | One control two ways |
| `SourcesPanel.tsx:99` | `[font-family:monospace] text-[12px]`, raw sizes at 402 and 422 | Change: tokens | Off-token type |
| `ui/src/components/ui/Toast.tsx:74` | `border-l-[3px] bg-paper`, a coloured stripe per variant; the board draws a graphite-filled toast with no stripe | Owner (below) | Side stripe, drift |
| `ui/src/components/ui/EmptyState.tsx:16` | Centred dashed box, 28 px icon over the heading; the board's states are left-aligned paper cards with no icon | Owner (below) | Icon over heading |
| `ui/src/components/reader/Rail.tsx:55`, `ItemList.tsx:133` | 3 px graphite bar on the current feed and item | Keep: drawn (board notes, "3 px graphite bar") | Side stripe |
| `ui/src/components/reader/views/LibraryPanel.tsx:180` | Left border on a saved note | Keep: a quote's border | Side stripe |
| `ui/src/components/Sidebar.tsx:42` | `border-l border-hairline` between places | Keep: a divider | Side border |
| `ui/src/components/editor/InspectorPane.tsx:140` | `shadow-hinged` (22 px soft shadow) on a bordered card | Keep: the recorded hinge; the critique dismissed `gpt-thin-border-wide-shadow` | Border and shadow |
| hatch, `stage-grid`, fades, `TissueCorner` | Hatch, 26 px grid, scroll fades, dog-ear gradient | Keep: the recorded material, ruled in the critique | Gradient |
| `ui/src/components/ui/Marks.tsx:41` | `-rotate-7` Published stamp | Keep: drawn, `design-components.md` | Gratuitous motion |
| `ui/src/components/editor/preview/SlideCanvas.tsx:11-15` | 3 px inset frames on the current slide | Keep: drawn (2 px frame in the strip) | Side stripe |
| `ui/src/components/ApiHealthDot.tsx:41` | `pulse` icon | Keep: a static ECG icon, drawn | Pulsing dot |
| `ReadingPane.tsx:91`, `LibraryPanel.tsx:136` | `↗` text arrow | Keep | Emoji as icon |

Searched and not found: gradient text, purple-to-blue palette, glows, eyebrow chips, numbered section labels, bounce
or pulse animation, all-caps body text (the wordmark's `uppercase` is CSS), cards in cards (Settings and Account cards
are siblings), emoji icons (`Icon.tsx` is custom SVG).

## Owner calls

1. **Quotes and apostrophes.** Curly apostrophes: 1 line in 1 file (`ui/src/components/auth/messages.ts:41`).
   Straight apostrophes: 3 UI lines (`InspectorPane.tsx:147`, `LibraryPanel.tsx:209`, `SourcesPanel.tsx:486`). Curly
   double quotes: 8 lines in 2 files (`PostsIsland.tsx` 133, 148, 165, 178, 426, 441; `ReaderIsland.tsx` 475, 617), plus
   the clipboard line, against 2 straight pairs. Estate-wide call. Here the board drew straight apostrophes (30 twin
   lines, none curly), so the curly ones are the odd ones out. Recommend going straight in these 9 lines; the only test
   that touches a curly quote asserts the clipboard text, which stays.
2. **Source or feed.** The glossary says a source is a feed. The Reader's tab is "Sources", its rail "Feeds", its
   empty states "No feeds yet" with `Add a source` (`ReaderIsland.tsx:555,557`) and "No sources yet" with `Add first feed`
   (`SourcesPanel.tsx:395,397`). Both words are drawn. Keep both, or settle on "feed" for the thing and "Sources" for
   the settings view only. Recommend keep: each reads right where it sits.
3. **Two failure phrasings.** `Could not load the themes.` (`EditorIsland.tsx:310`) against `Failed to load the
   library` (`LibraryPanel.tsx:42`) and the drawn `Failed to load sources`. Keep both, or one form. Recommend keep.
4. **The toast** (look). Board: graphite fill, no stripe. Code: paper with a 3 px stripe per variant. The code dates from
   2026-11-12 and the Contact sheet commit of 2026-11-13 kept it. Align to the drawn toast, or keep. Recommend align:
   it is the approved look and removes the stripe.
5. **The empty state** (look). Left-aligned paper card with no icon (drawn) against the centred dashed box with an icon
   (`EmptyState.tsx`, built 2026-11-13). Recommend align to the drawn one.

## Found while reading

No pattern, so outside the counts: the preview's empty-state hint (`PreviewPane.tsx:197`) differs from the board's
proposed one and predates it (2026-08-31); the tab title and sign-in title say `newspapper` in lower case while the board
draws `Newspapper`; `core/src/uploads/index.ts:144` and `api/src/features/uploads/routes.ts:111` carry `(10 MB)` as text beside `MAX_UPLOAD_BYTES`
(`10 * 1024 * 1024`), which agree today.

## What the pass would do

- **Files.** Words: `ui/src/layouts/App.tsx`, `pages/Login.tsx`, `components/posts/PostsIsland.tsx`,
  `settings/SettingsIsland.tsx`, `reader/views/SourcesPanel.tsx`, `LibraryPanel.tsx`, `reader/Rail.tsx`,
  `auth/messages.ts`, `ErrorBoundary.tsx`, `ApiHealthDot.tsx`; `core/src/wizard/{parse,lint,bindings,catalogue}.ts`,
  `core/src/uploads/{index,image}.ts`, `core/src/storage/sources.ts`; `api/src/features/uploads/routes.ts`. Look:
  `LoginIsland.tsx`, `ImagePicker.tsx`, `settingsLooks.ts`, `PreviewPane.tsx`, `SourcesPanel.tsx`.
- **Tests that move.** `ui/src/routes.test.tsx:67` (`"Reader — newspapper"`) and `ui/src/components/auth/messages.test.ts:24`
  (`"Something went wrong. Try again."`). The parse tests match fragments that stay (`parse.test.ts:143,162,178,183`,
  `parse-depth.test.ts:21`). No test or e2e spec asserts the other strings (grep over `ui`, `core`, `api`, `e2e`).
- **Deploy.** Server and web both change: `node cli.ts newspapper server` from vps-deploy (the stack has no `deploy`
  phase; `status.md` names `all` for older steps).
- **Size.** Sonnet. Two commits: the words with their two tests, then the look. `npm run check` once at the end.
