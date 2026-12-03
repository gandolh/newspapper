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


## Outcome (2026-12-03)

Built in 83f4736 (the editing mode) and b7837d4 (the `editor-layout-editing` shot screen).

A double-click on a text block in the editor view makes its text editable where it stands. `EditableText.tsx` (new, in `editor/preview/`, beside `TNodeView`) is a `contentEditable="plaintext-only"` span that takes focus with its text selected; Enter commits, leaving commits (blur), Esc restores and calls `preventDefault` and `stopPropagation` so the view stays open. `TNodeView` gets `gestures.editing` (`{ offset, child, initial, onCommit, onCancel }`): the node being edited drops its drag binding and its `touch-none` class, and stops `pointerdown`. A text-kind node (`Heading`, `Text`, `Kicker`, `Source`) edits its own span; a box (`Item`, `Quote`, `Stat`) edits the child at index `child` (1 for `Item`, which has the bullet first, else 0), so the bullet, `by` and `label` stay as they were. The logic is `layout-editor/useTextEdit.ts` (split out of `LayoutEditor.tsx`, which would have passed 400 lines): it reads the block's text from the document, finds out whether the whole text is one binding (`findBindings`, `isBindableField`), and commits through `setTextContent` or, for a single binding, `setHeadField` (an empty value commits nothing). A single-binding block edits the resolved post field and shows a `FieldMark` ("Post title", "Post date" and so on) above it; mixed text such as `Published {date}` edits the source text with its tokens. The block toolbar hides while a block is edited. The host (`EditorIsland`) opens the view with `editOnOpen` when a double-click on the main stage lands on a text component (checked with `getComponentSpec(type).children === "text"`); anywhere else the view opens as before. The view starts the edit 150 ms after it opens, so the dialog's initial focus on the stage cannot steal it. The folder's dependency rules hold: `useTextEdit.ts` imports only `edits.ts`, `paths.ts`, `preview/` and core's `wizard`.

Tests (`LayoutEditor.test.tsx`, 8 new): a literal heading typed and committed with Enter; Esc with no `onChange` and the view still open; `{title}` shows the post title, commits to `<title>` and leaves `{title}` in the heading; an emptied `{title}` commits nothing; `Published {date}` shows its token and the commit keeps `{date}`; an `Item` edits its text and keeps its bullet; the edited block loses `touch-none`; `editOnOpen` opens already editing. By hand on the dev server (scratch API, database and account, 1280×800): a new post, a double-click on the cover heading on the main stage opened the view titled `1/2` with the heading editing and the "Post title" mark; typing "A Brand New Title" and Enter put it in the doc bar, in the source's `<title>` and in slide 1, and `{title}` stayed in the heading.

Checks: `LayoutEditor.test.tsx` 14 passed; the editor and layout-editor folders 165 passed; `npm run check:conventions` 0 errors (rule-11 warning on `LayoutEditor.tsx` avoided, 399 lines); `npx playwright test -c e2e/playwright.config.ts floor -g editor` 14 passed; `npm run check` exit 0 after the last change (two earlier runs failed only on a timing test under load 14 to 21, `base-urls.test.ts` then `scrape.test.ts`, which passes alone in 1 s).

Shots in `corpus/verify/23/` (1280×800 light, 390×844 dark): `before-editor-layout-light-1280.png`, `before-editor-layout-dark-390.png`, `after-editor-layout-light-1280.png`, `after-editor-layout-dark-390.png`, `after-editor-layout-editing-light-1280.png`, `after-editor-layout-editing-dark-390.png`, and `hand-title-editing-light-1280.png` (the `{title}` heading with its mark, from the dev server).

Deviations: a new file `editor/preview/EditableText.tsx` (the brief owned `TNodeView.tsx` for "a way to make one text node editable"); `layout-editor/dragTypes.ts` took the `DragSession` type so `LayoutEditor.tsx` stays under 400 lines; the Floor's own screen list is unchanged, so the editing screen is a shots screen only. The starter's cover `Kicker` says "New post" and its `Heading` is `{title}`, so the hand check's "cover heading" is the `Heading`, not the first block. Corpus links to the brief were repointed in `log.md`.

Owner step: `node cli.ts newspapper server` from vps-deploy. It ships with briefs 18 to 22, all Ready for deploy on 2026-12-03.
