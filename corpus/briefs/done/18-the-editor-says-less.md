# Brief 18: The editor's main screen says less, and its markup messages lose their dashes

**Depends on:** nothing.

**Builder:** Sonnet. Strings and a few class names on one screen, with the tests that match them.

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

Filed 2026-12-02 from the owner's asks of that day. First of eight briefs (18-25) that answer one message about the
editor. This one is words only: it runs first because it touches nothing the later briefs restructure.

## Context

The owner, 2026-12-02: "Newspapper looks pretty busy. I like the layout and style, but it feels like the ui is to
agglomerate. Can we do something to make it less narative?"

The layout and the style stay. What makes the editor read as narrative is the helper text under its controls, much of
it saying what the control beside it already says, and the em dashes in the markup's own messages. Brief 17 listed the
second kind as Change rows in [the unslop todo](../../todos/unslop-the-ui.md), waiting for the owner's go. This ask is
that go, for the editor's screen.

Helper text on the editor today (`ui/src/components/editor/`):

- `PalettePane.tsx:154`: "Drag into a slot, or click to add to the selection." (or "Fix the markup before adding
  components." while the source is broken). The chips are the drag-and-click targets; a chip with nowhere to go is
  already hatched, and the doc bar already says "2 errors".
- `InspectorPane.tsx:174-176`: "Click a node in the preview, or put the cursor inside one in the source." under
  "Nothing selected".
- `InspectorPane.tsx:251-255`: every scale prop's chip row has the hint `` `${propSpec.description} Default: md.` ``
  (or `Inherited: left.`). The highlighted chip already shows the value; the Reset button, disabled, already shows it
  is the default. The descriptions are `catalogue.ts:64-66` ("Type or spacing step from the theme scale." and two more).
- `InspectorPane.tsx:228`: the Content field's hint "Text only. {title}, {date} and the other head fields resolve
  here."
- `InspectorPane.tsx:283`: the image `src` field's hint "The upload this references." / "No image chosen yet."
- `PreviewPane.tsx:180-186`: when a theme lacks tokens, a two-sentence paragraph ("The theme does not define every
  token these slides ask for. The marked nodes render incompletely here, and the renderer will refuse them outright.")
  under a head mark that already says "3 unthemed nodes". `PreviewPane.tsx:57-58`: that paragraph and the theme-load
  error carry a 2 px left stripe (`FINDING`), a todo look row.

The approved design ([design/estate-redesign/](../../../design/estate-redesign/README.md)) drew the palette hint and
"Nothing selected" with its sentence word for word, and [ai-tells.md](../../wiki/ai-tells.md) lists them as Keep for
that reason. The owner's ask of 2026-12-02 overrides those Keep verdicts.

## Decisions

All settled. None of them is open.

- **What goes.** The palette hint paragraph in both states. The sentence under "Nothing selected" (the pointer icon and
  "Nothing selected" stay). The scale props' hints, except one word, "Inherited", when `align` is inherited, since that
  is the one fact the chip row cannot show. The image `src` hint: an empty field shows the placeholder "No image
  chosen" instead. The theme-token paragraph becomes one line, "The renderer refuses unthemed nodes.", with the first
  problem under it as today.
- **What stays.** The free-text props' hints (`Quote.by`, `Stat.label`, `Image.alt`): their names alone don't say what
  goes in them. The component description under the selected node's name. Every mark, label and state word the board
  drew ("Compiles", "Saved", "Sets clean", "1 : 4", "1080 × 1080").
- **The Content hint** becomes "{title} and {date} fill in from the post." It teaches bindings, which briefs 20 and 23
  rely on, in half the words.
- **The markup's messages.** The 13 rows of the todo's group "The markup's own messages" change as the todo proposes:
  the em dash becomes a full stop and a capital. They show in the source pane's findings list and the inspector. One row
  of the group (`core/src/uploads/image.ts:117`) shows in the image picker, a dialog over the editor; it goes with its
  group.
- **The stripe.** `PreviewPane.tsx:58` follows the todo's look row: no stripe and no left padding, `grease` text, led
  by the alert icon, as the galley's `Finding` (`ui/src/components/ui/Marks.tsx`) does.
- **Left for later briefs, so this one doesn't touch them:** the Post note at `InspectorPane.tsx:146-148` and the whole
  Post section (brief 20 removes it), the strip's "Slide n" captions, the "Slide n" label, the slide tools and the
  empty stage's hint (brief 19 rebuilds the stage). The todo's other rows (Login, Settings, Posts, the Reader, the tab
  title, uploads' size messages) wait for their own go.
- **The todo.** The 13 message rows and the `PreviewPane.tsx:58` look row are marked promoted to this brief; the todo
  stays `status: open` for the rest.

## Files you OWN

- `ui/src/components/editor/PalettePane.tsx`, `InspectorPane.tsx`, `PreviewPane.tsx` (the `FINDING` class and the
  theme-token paragraph only)
- `core/src/wizard/parse.ts`, `lint.ts`, `bindings.ts`, `catalogue.ts` (the two description strings only),
  `core/src/uploads/image.ts` (the one message)
- The tests that assert these strings, if any match (see step 1)
- The closeout: the outcome note, `corpus/log.md`, `corpus/wiki/status.md`, `corpus/wiki/design-components.md` (the
  palette and inspector paragraphs), `corpus/wiki/ai-tells.md` (mark the overridden Keep rows), and
  `corpus/todos/unslop-the-ui.md` (delete the promoted rows at close, per the corpus workflow)

## Files you must NOT touch

- The stage, the strip, the slide tools and the empty stage in `PreviewPane.tsx` (brief 19).
- The Post section of `InspectorPane.tsx` (brief 20).
- Any screen other than the editor; any other todo row.

## What to do

1. `grep -rn` each string you change over `ui/src`, `core/src`, `api/src` and `e2e`. Brief 17 found the parse tests
   match fragments that survive (`parse.test.ts:143,162,178,183`, `parse-depth.test.ts:21`); confirm that and update any
   test that matches a whole string.
2. Before shots: `SHOTS_DIR=<scratch folder outside the repo> npx playwright test -c e2e/playwright.config.ts shots -g
   editor` (1280×800 light and 390×844 dark are in the set).
3. The palette, inspector and preview changes in Decisions.
4. The 13 message rows, exactly as the todo proposes.
5. After shots, same command, into a second folder. Count the lines of helper text in the right column before and
   after at 1280 for the outcome note.

## Acceptance

- [ ] No string in Decisions' "What goes" is left in `ui/src` (grep).
- [ ] `grep -n "—" core/src/wizard/parse.ts core/src/wizard/lint.ts core/src/wizard/bindings.ts` finds no message
  string (comments and tests aside); the two catalogue descriptions and the image message have no dash.
- [ ] `PreviewPane.tsx` has no `border-l-2`.
- [ ] `npx vitest run core/src/wizard ui/src/components/editor` passes; `npm run check` exits 0 once at the end.
- [ ] `npx playwright test -c e2e/playwright.config.ts floor -g editor` passes.
- [ ] Before and after shots taken; the outcome note names the folders and the helper-line count.
- [ ] End move `ready_for_deploy`.

## Owner steps

- `node cli.ts newspapper server` from vps-deploy (the stack has no `deploy` phase; the image builds the web). It can
  ship with briefs 19 and 20.

## Owner decisions

- Asked 2026-12-02 (owner): "make it less narative", "I like the layout and style". Taken as the go for the todo's
  editor rows and as permission to drop the board's drawn helper sentences on this screen.
- Controller's calls (owner may overrule): the Content hint is shortened, not dropped; the free-text props keep their
  hints.

## Outcome (2026-12-02)

Built as specified. The palette hint, the "Nothing selected" sentence, the scale props' hints (only `Inherited` stays), the image `src` hint (now the placeholder "No image chosen") and the theme-token paragraph (now "The renderer refuses unthemed nodes.") are gone or shortened. The Content hint reads "{title} and {date} fill in from the post." The 13 markup messages lost their em dashes; the stripe on `FINDING` is gone and an alert icon leads it. No test matched a whole string, so none changed.

Helper text in the right column at 1280 (a slide selected, above the fold): 5 lines before (2 in the palette, 3 in the Post note), 3 after. The Post note waits for brief 20. Below the fold, each of the selected node's scale props lost two lines of hint. Shots: `corpus/verify/18/` (`before-` and `after-`, light 1280 and dark 390). Checks: `npm run check` 0, the wizard and editor vitest files 0, `floor -g editor` 0.

Owner step: `node cli.ts newspapper server` from vps-deploy. It can ship with briefs 19 and 20.
