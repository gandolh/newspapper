# Brief 20: The post title is edited where it shows, and the other post fields wait behind a Post details button

**Depends on:** 19 (same screen, run in order).

**Builder:** Sonnet. The inspector loses a section, the doc bar gains an inline title field and a popover.

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

Filed 2026-12-02 from the owner's asks of that day (briefs 18-25).

## Context

The owner, 2026-12-02: "I think the fields from Post can be hidden. Like clicking on a title input and edited it's
value should globally edit all the titles."

Today `ui/src/components/editor/InspectorPane.tsx:143-162` opens the inspector with a "Post" section: a note about the
`<head>` block and six fields, Title, Description, Keywords, Date, Caption and Hashtags (`WZD_HEAD_FIELDS`,
`core/src/wizard/catalogue.ts:69`), each committing through `setHeadField` (`ui/src/components/editor/edits.ts:227`).
It is the tallest thing in the right column at 1280.

The approved design put it there on purpose: the judges' ruling 2 of the redesign
([design/estate-redesign/judge/newspapper/RESULT.md](../../../design/estate-redesign/judge/newspapper/RESULT.md)) asked
that "Title, Description and Keywords are reachable beside the preview without scrolling", and
[design-components.md](../../wiki/design-components.md) §5 records the inspector "headed by `Post`". The owner's ask of
2026-12-02 overrides both: the fields leave the main view, and the title stays one click away in the doc bar.

How the title reaches the screen today:

- **One field.** A post has one title, `<head><title>`. The doc bar shows it as the board title
  (`EditorIsland.tsx:483-485`), the Posts list shows the column derived from it on save, and any text on a slide that
  says `{title}` resolves to it at compile (`core/src/wizard/bindings.ts`). Editing the field once already changes
  every one of those places.
- **No slide shows it unless asked.** A slide's `Heading` is that slide's own words. Neither the starter document
  (`ui/src/components/editor/starter.ts`) nor the samples (`core/src/wizard/samples.ts`) use `{title}`, so on a new
  post the title shows only in the doc bar and the Post field. There are no per-slide copies of the title anywhere, so
  "all the titles" are the places above, not one copy per slide.

## Decisions

All settled. None of them is open.

- **The model stays post-level.** `<head><title>` is the only title. A slide shows it by saying `{title}`; a slide
  whose heading has its own words keeps them, and that is the per-slide override, with nothing new to store. Rejected:
  a title field per slide (carousel slides carry different headlines, and two copies would drift).
- **The Post section leaves the inspector.** The inspector becomes the Selection sheet alone: the dashed rule and the
  "Post" heading go, "Selection" heads the sheet.
- **The title is edited where it shows: the board title.** A click on the board title (or Enter while it has focus)
  turns it into a text field set in the same type, in place, as a document name is renamed in Google Docs or Figma.
  Enter or leaving the field commits through `setHeadField(source, "title", value)`; Esc puts the old title back. An
  empty title is not committed (the title is required, lint rule `missing-title`); the old one comes back. On hover
  and focus the title shows the canvas's dashed `graphite-tint` outline and the `pencil` icon after it, so it reads
  as editable without a permanent control. Its accessible name is "Post title".
- **The other five fields go behind one button.** A "Post details" button in the doc bar, before the slide theme
  select, opens a popover with Description, Keywords, Date, Caption and Hashtags, the same fields and commit behaviour
  as today (`DraftField` moves to its own file so the popover can use it). The popover is a Base UI Popover through a
  new `ui/src/components/ui/Popover.tsx`, as the base-ui skill's wrapper shows. On a phone it opens full width under
  the button.
- **The starter shows the title on its cover.** The starter document's first `Heading` becomes `{title}`, so a new
  post prints its title on slide 1 and renaming the post in the doc bar changes slide 1 too. That is the owner's
  "edit once, change all" made visible. Existing posts are not touched.
- **On the canvas.** Editing text on the slides in place, including a `{title}` heading, waits for the editor view
  (brief 23): at the stage's ¼ scale a `Text` at `md` (the theme's `headline-md`, 44px) is 11 screen pixels and a
  `Kicker` (20px) is 5, too small to edit. Until then a click selects, as today,
  and the inspector's Content field edits.

## Files you OWN

- `ui/src/components/editor/InspectorPane.tsx` (the Post section out), `ui/src/components/editor/EditorIsland.tsx`
  (the doc bar), `ui/src/components/editor/DraftField.tsx` (new, moved out of the inspector),
  `ui/src/components/editor/PostDetails.tsx` (new), `ui/src/components/editor/starter.ts`
- `ui/src/components/ui/Band.tsx` (an editable variant of `BoardTitle`, or a new `EditableTitle` beside it),
  `ui/src/components/ui/Popover.tsx` (new), `ui/src/components/ui/index.ts`
- Tests beside the new files; the starter's users `highlight.test.ts`, `slots.test.ts`, `paths.test.ts`,
  `edits.test.ts` if their fixed offsets move
- `e2e/shots.spec.ts` (an `editor-post-details` screen)
- `docs/making-a-post.md` line 7 ("the post's fields")
- The closeout: the outcome note, `corpus/log.md`, `corpus/wiki/status.md`, `corpus/wiki/design-components.md` (the
  inspector paragraph), `corpus/wiki/decisions-authoring.md` (one entry: the title is post-level, shown by `{title}`), and one line
  under "The owner's decisions" in `design/estate-redesign/README.md` saying the judges' ruling 2 was overridden on
  2026-12-02 by this brief

## Files you must NOT touch

- `core/` (the binding and the head fields already work; nothing in the language changes).
- The stage (`PreviewPane.tsx`), the palette.

## What to do

1. Before shots: `SHOTS_DIR=<scratch folder outside the repo> npx playwright test -c e2e/playwright.config.ts shots -g
   editor`.
2. Move `DraftField` out; build `Popover.tsx` and `PostDetails.tsx`; remove the inspector's Post section.
3. The editable board title, per Decisions.
4. The starter's first `Heading` reads `{title}`. Run the four starter-based tests; where they assert fixed offsets or
   slices of the starter, update the expected values, not the logic.
5. Tests: typing a new title and pressing Enter writes `<title>New</title>` into the source; Esc leaves the source
   unchanged; an empty title leaves it unchanged; the starter document lints clean and its slide 1 compiles to text
   equal to `STARTER_TITLE`; the popover's Caption field commits through `setHeadField("caption", ...)`.
6. Add `editor-post-details` to `e2e/shots.spec.ts` (opens the popover). After shots into a second folder.

## Acceptance

- [ ] `InspectorPane.tsx` renders no head field: `grep -n "WZD_HEAD_FIELDS\|HEAD_LABELS"
  ui/src/components/editor/InspectorPane.tsx` finds nothing.
- [ ] The tests in step 5 pass; `npx playwright test -c e2e/playwright.config.ts floor -g editor` passes (focus ring
  on the title and the Post details button, no overflow at 390 and 360).
- [ ] By hand on the dev server: a new post shows its title on slide 1; renaming it in the doc bar changes slide 1, the
  `<title>` line in the source and, after the save, the Posts list.
- [ ] `npm run check` exits 0 once at the end.
- [ ] Before and after shots (1280×800 light, 390×844 dark, plus `editor-post-details`) named in the outcome note.
- [ ] End move `ready_for_deploy`.

## Owner steps

- `node cli.ts newspapper server` from vps-deploy. It can ship with briefs 18 and 19.

## Owner decisions

- Asked 2026-12-02 (owner): "the fields from Post can be hidden. Like clicking on a title input and edited it's value
  should globally edit all the titles."
- Controller's calls (owner may overrule): the title is edited in place in the doc bar; the other five fields sit in a
  "Post details" popover; the starter's cover heading becomes `{title}`; slide headings stay each slide's own words.

## Outcome (2026-12-02)

Built as specified, in commit badd0c5. The inspector is the Selection sheet alone. A new `EditableTitle` in `ui/Band.tsx` renders the doc bar title as a button (pencil and dashed outline on hover, the 2px ring on focus) that turns into a field on click: Enter or leaving commits through `setHeadField(source, "title", value)`, Esc and an empty title put the old one back. `DraftField` moved to `editor/DraftField.tsx`. `PostDetails.tsx` holds Description, Keywords, Date, Caption and Hashtags in a Base UI popover (new `ui/Popover.tsx`, not modal, 340px, nearly full width on the phone). The starter's cover heading is `{title}`; `paths.test.ts` moved one offset (the cursor probe now lands in `{title}`), nothing else in the starter tests changed.

Deviations: on the phone the Post details button sits in the Save/Render row, as a second instance of the component hidden on desktop (and the desktop one hidden on the phone), because beside the status marks it pushed the theme select to its own row and grew the doc bar by 58px. With that, the doc bar at 390 is the same height with the 2-line sample title; a one-line title is 48px tall now (tap target) against 26px before, so a short title makes the bar about 22px taller and the 220px in the phone pane height rule is untouched. `counts` passes at 390 and 360 with the sample title.

Checks: `npm run check` exit 0; `floor -g editor` 7 passed; `counts` 5 passed; unit tests for the title (Enter, Esc, empty), the starter (lints clean, slide 1 text equals `STARTER_TITLE`, follows a rename) and the popover's Caption commit. By hand against the real API with a scratch database and account: a new post showed "Hello, Wizard" on slide 1; renaming it to "Trams after dark" changed slide 1 and the `<title>` line, and after Save the Posts list showed the new title. The e2e stub does not derive the Posts list from a save, so the stub was not used for that.

Shots in `corpus/verify/20/`: `before-editor-light-1280.png`, `after-editor-light-1280.png`, `before-editor-dark-390.png`, `after-editor-dark-390.png`, `editor-post-details-light-1280.png`, `editor-post-details-dark-390.png`. The first `shots -g editor` run once failed on `editor light 1280` (settle) and passed on rerun.

Owner step: `node cli.ts newspapper server` from vps-deploy. It ships with briefs 18 and 19.
