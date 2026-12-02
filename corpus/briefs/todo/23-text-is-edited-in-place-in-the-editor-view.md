# Brief 23: Text is edited in place in the editor view, and a {title} heading edits the post title everywhere

**Depends on:** 20 (the title model), 22 (the editor view).

**Builder:** Sonnet. One editing mode inside the editor view's folder, on top of the existing text and head edits.

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

Filed 2026-12-02 from the owner's asks of that day (briefs 18-25).

## Context

The owner, 2026-12-02: "I think the fields from Post can be hidden. Like clicking on a title input and edited it's
value should globally edit all the titles."

Brief 20 settled the model: one post title, `<head><title>`, edited in place in the doc bar and shown on a slide only
where the slide's text says `{title}` (the starter's cover heading does, from brief 20). This brief adds the other half
of "clicking on a title": editing words on the slide itself.

Today text is edited only through the inspector's Content field (`InspectorPane.tsx`, `setTextContent` in
`ui/src/components/editor/edits.ts:141`) or the source. A tap on the stage selects (`TNodeView.tsx`). Brief 20 left
in-place editing for the editor view because the main stage shows slides at ¼, where a `Text` at `md` (the theme's
`headline-md`, 44px) is 11 screen pixels. The view shows the slide at ½ (brief 22), where it is 22.

The text components are `Heading`, `Text`, `Item`, `Kicker`, `Quote`, `Stat` and `Source` (catalogue entries with
`children: "text"`). Bindings are parsed by `findBindings` and resolved by `resolveBindings`, both exported from
`@newspapper/core/wizard`.

## Decisions

All settled. None of them is open.

- **Double-click edits.** In the editor view, a double-click on a text block makes that block editable where it
  stands (`contentEditable="plaintext-only"` on the rendered text, inside the slide's scale), as Google Slides and
  Canva edit a text box. A single click still selects, and dragging still moves, so the gestures don't collide. Enter
  commits (Shift+Enter is not a line break: the markup collapses whitespace); leaving the block commits; Esc puts the
  old text back. The block keeps the selected outline while editing and is not draggable.
- **Plain text goes to the block.** The commit writes through `setTextContent`, which already strips `<` and
  collapses whitespace.
- **A text that is one binding edits the post field.** When the block's whole text is a single binding, such as
  `{title}`, the editable text shows the resolved value and the commit writes `setHeadField(field, value)`. The post
  title then changes in the doc bar, in the source's `<title>` and on every slide that says `{title}`. While editing,
  a small mark above the block reads "Post title" (or "Post date", "Post caption"), so the reach of the edit is visible.
  An empty title is not committed, as in the doc bar.
- **Mixed text shows its tokens.** A block like `Published {date}` shows `Published {date}` while being edited, and
  the commit writes the block's own text. Its binding keeps working.
- **Straight from the main stage.** A double-click on a text block on the main stage opens the editor view on that
  slide with the block already in editing mode, so "click the title and type" is one gesture from either screen.
- **Props stay in the inspector.** `Quote.by`, `Stat.label` and `Image.alt` are not edited in place.
- **Inside the folder.** The editing mode lives in `ui/src/components/layout-editor/` and reaches the document only
  through its props (`onChange`) and the edit functions brief 22 allows, so the folder boundary holds.

## Files you OWN

- `ui/src/components/layout-editor/` (the editing mode and its tests), `ui/src/components/editor/preview/TNodeView.tsx`
  (a way to make one text node editable), `ui/src/components/editor/PreviewPane.tsx` and `EditorIsland.tsx` (opening
  the view in editing mode only)
- `e2e/shots.spec.ts` (an `editor-layout-editing` screen)
- The closeout: the outcome note, `corpus/log.md`, `corpus/wiki/status.md`, `corpus/wiki/design-components.md` (the
  editor view part), and a new todo `corpus/todos/retake-the-readme-images.md`: `docs/images/editor.webp`,
  `docs/images/editing.gif` and their alt text in `README.md` and `docs/making-a-post.md` still show the strip and the
  palette; `docs/images/shots.md` says how to retake them

## Files you must NOT touch

- `core/` (bindings, the formatter and the head fields already do what this needs).
- The drop rules and the folder's dependency-cruiser rules.

## What to do

1. Before shots of the editor view: `SHOTS_DIR=<scratch folder outside the repo> npx playwright test -c
   e2e/playwright.config.ts shots -g editor-layout`.
2. Build the editing mode per Decisions.
3. Tests: double-click a `Heading` with literal text, type, Enter: `onChange` gets the source with the new heading;
   Esc: no `onChange`; a `Heading` reading `{title}`: the editable shows the post title, and the commit changes
   `<title>` and leaves `{title}` in the heading; an empty commit on `{title}` changes nothing; `Published {date}`
   shows its token while editing; a drag does not start on a block being edited.
4. Add `editor-layout-editing` to `e2e/shots.spec.ts` (the view with a heading in editing mode). After shots.

## Acceptance

- [ ] The tests in step 3 pass; `npm run check:conventions` passes (the folder boundary still holds).
- [ ] By hand on the dev server: in a new post, double-click the cover heading on the main stage, type a new title,
  press Enter; the doc bar, the source's `<title>` and slide 1 all show it.
- [ ] `npx playwright test -c e2e/playwright.config.ts floor -g "editor"` passes; `npm run check` exits 0 once at the
  end.
- [ ] Before and after shots (1280×800 light, 390×844 dark) named in the outcome note; the retake todo is filed.
- [ ] End move `ready_for_deploy`.

## Owner steps

- `node cli.ts newspapper server` from vps-deploy.

## Owner decisions

- Asked 2026-12-02 (owner): "clicking on a title input and edited it's value should globally edit all the titles."
- Controller's calls (owner may overrule): double-click to edit (single click stays select); a block whose whole text
  is one binding edits the post field, with a "Post title" mark while editing; in-place editing only in the editor
  view, reached from the main stage by the same double-click.
