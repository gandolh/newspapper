# Brief 22: Drag-and-drop moves into a full-screen editor view, built as a self-contained folder

**Depends on:** 21 (the drop rules it carries over).

**Builder:** Opus. A new view, a folder boundary enforced by dependency-cruiser, and drag code moved out of the main
screen.

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

Filed 2026-12-02 from the owner's asks of that day (briefs 18-25).

## Context

The owner, 2026-12-02: "The drag and drop functionality is cool but maybe we can do it in a dedicated editor view,
like a modal view where the canvas is the main focus, enlarged and drag and drop has a flex-styled move. [...] Maybe
this one can also be a library-styled."

Today drag-and-drop lives on the main editor screen, which the owner finds crowded:

- The **palette** (`ui/src/components/editor/PalettePane.tsx`) is a card at the top of the right column, above the
  inspector. Its chips drag onto the stage or, on a click, insert into the selection (`targetFor`, `paletteInsert`
  and `unavailable` in `EditorIsland.tsx:175-228`).
- **Node drag** starts in `TNodeView.tsx` (`useDrag`: a tap selects, a drag moves). Drop zones come from
  `preview/slots.ts`, are measured in `preview/SlideCanvas.tsx` and resolved by `dragTypes.ts` and `endDrag`
  (`EditorIsland.tsx:230-263`), with the rules brief 21 built.
- A dropped `Image` opens the `ImagePicker` through `pendingImage` (`EditorIsland.tsx:95-96, 203-213, 608-630`).
- The stage shows every slide at ¼ (brief 19) on a 1280×800 screen, so a block is small to aim at.

The approved design drew the palette in the right column, above the inspector (design-components.md §5, "The Right
Column", and the board notes' palette and right-column lines in
[design/estate-redesign/manifests/newspapper.board-notes.md](../../../design/estate-redesign/manifests/newspapper.board-notes.md)).
The owner's ask of 2026-12-02 overrides where it sits. The palette's own rulings (groups collapse, every word in a
collapsed group is a working chip, the open state is remembered: [decisions-ui.md](../../wiki/decisions-ui.md)) move
with it into the view unchanged.

## Decisions

All settled. None of them is open.

- **Drag leaves the main screen; the palette goes with it.** On the main screen a click on the stage selects and a
  double-click opens the editor view on that slide, with the clicked block selected. Nodes no longer drag there. The
  right column holds the inspector alone. That is the plain reading of the ask, and it takes the palette's card off
  the busiest screen. Adding a component from the main screen means typing it or opening the view.
- **The editor view.** A full-screen dialog titled by the slide. It is a full-screen variant of
  `ui/src/components/ui/Modal.tsx` (a `size="full"` prop or a sibling wrapper in `components/ui/`), because the house
  check `check-base-ui` (rule 3) allows Base UI imports only inside a ui folder. The view has a top bar with the
  slide's label (`2/5`), previous and next slide buttons, and "Done"; the palette as a rail on the left (its four groups, click-to-insert into the selection as today); the slide
  in the middle at the largest of ½ and ¼ that fits (½ at 1280×800), on the stage grid with crop marks. Esc and Done
  close it. It opens from the slide menu's new item "Edit layout" (brief 19's menu) and from a double-click on a slide.
- **What the view edits.** Every drop, insert and delete is written straight to the post through the host's `write`,
  so the source pane, autosave and the stage behind stay current; there is no separate save. A selected block shows a
  small floating toolbar with Duplicate and Delete; the Delete key does the same. Props stay in the main inspector.
- **Images.** Dropping or clicking `Image` asks the host for an upload through a `requestImage(): Promise<string |
  null>` prop; the host opens today's `ImagePicker` and resolves with the chosen ref, or null on cancel.
- **On a phone** the view is the whole screen: the slide at ¼ with the palette's groups as a scrolling chip row under
  it. Drag works by touch as today (`touch-none` on nodes).
- **"Library-styled" means a folder boundary. There is no package yet.** The view lives in
  `ui/src/components/layout-editor/` with one entry, `index.ts`, exporting `LayoutEditor` and its props type. All
  data comes in through props (`open`, `source`, `slideIndex`, `theme`, `uploadBaseUrl`, `onChange(source,
  selection)`, `onSlideChange`, `requestImage`, `onClose`); it fetches nothing and reads no app state. It may import
  `react`, `@use-gesture/react`, `@newspapper/core/wizard` and `/templates`, the app's primitives in
  `ui/src/components/ui/`, `ui/src/lib/cn.ts`, the slide renderer in `ui/src/components/editor/preview/` and the
  document edits in `ui/src/components/editor/edits.ts` and `paths.ts`. Nothing else in the app, and nothing outside
  the folder imports past `index.ts`. Extracting it later means moving the renderer and those two edit modules with
  it, plus a copy of the primitives it uses.
- **The boundary is checked.** Two `forbidden` rules in `.dependency-cruiser.cjs` (it extends the house preset;
  `npm run check:conventions` runs it): `layout-editor` may not import outside the list above, and no module outside
  the folder may import a file in it other than `index.ts`.
- **What moves into the folder:** `PalettePane.tsx`, `dragTypes.ts`, `preview/slots.ts` and the drop functions from
  brief 21, with their tests; the zone measuring and the drop indicator now in `SlideCanvas.tsx` (its effect at lines
  52-113 today and the overlay after it); and the drag half of `EditorIsland.tsx` (`drag`, `zonesRef`, `activeZone`,
  the ghost, `targetFor`, `unavailable`). `SlideCanvas` keeps the rendering and the node registry, and hands the
  registered elements out (a callback or a ref) so the folder measures them. Otherwise `editor/preview` would import
  the folder's internals and close a cycle, which the new rules and the preset's `no-circular` both refuse.
  `TNodeView` gains a way to render without drag (the main stage) and a double-click callback.
- **No undo.** Today's drags have none; the view adds none. The source pane's text still holds the result.

## Files you OWN

- `ui/src/components/layout-editor/` (new: `index.ts`, the view, and the moved files)
- `ui/src/components/editor/EditorIsland.tsx`, `PreviewPane.tsx` (double-click, the menu's "Edit layout"),
  `preview/TNodeView.tsx`, `preview/SlideCanvas.tsx`; the moved files' old paths (deleted)
- `ui/src/components/ui/Modal.tsx` (the full-screen variant) or a sibling wrapper in `ui/src/components/ui/`
- `.dependency-cruiser.cjs` (the two rules), `knip.config.js` if the move needs it
- `e2e/floor.spec.ts` ("the palette" test opens the view first; the view joins the screens the Floor walks),
  `e2e/shots.spec.ts` (an `editor-layout` screen)
- The closeout: the outcome note, `corpus/log.md`, `corpus/wiki/status.md`, `corpus/wiki/design-components.md` (the
  right column and a new "Editor view" part), `corpus/wiki/decisions-ui.md` (an entry: drag lives in the editor view,
  2026-12-02, and why), `corpus/wiki/modules.md` or `architecture.md` where the UI's folders are listed, one line under
  "The owner's decisions" in `design/estate-redesign/README.md`

## Files you must NOT touch

- `core/`, the drop rules' behaviour (brief 21 settled it; move the code, don't change what it does).
- `InspectorPane.tsx` and the doc bar beyond removing the palette from the right column.

## What to do

1. Before shots: `SHOTS_DIR=<scratch folder outside the repo> npx playwright test -c e2e/playwright.config.ts shots -g
   editor`.
2. Add the two dependency-cruiser rules first and check they fail against a deliberate bad import, then remove it.
   (A rule that never fires is this repo's commonest false green: [green-because-nothing-ran.md](../../wiki/green-because-nothing-ran.md).)
3. Move the drag files into the folder and build the view per Decisions. Wire it into `EditorIsland` through
   `index.ts` only.
4. Take drag off the main stage: taps select, double-click opens the view, nothing drags.
5. Tests: the view's existing drag and slot tests pass from their new place; opening the view on slide 2 shows `2/N`
   and the next button moves to slide 3; Delete on a selected block calls `onChange` with the block removed; `Image`
   from the palette awaits `requestImage` and inserts nothing on null.
6. Update the Floor's palette test and add the view to the Floor's screens and to `shots.spec.ts`.
7. After shots: the main editor and the view, 1280×800 light and 390×844 dark.

## Acceptance

- [ ] `grep -rn "layout-editor/" ui/src --include=*.ts --include=*.tsx` outside the folder finds only imports of its
  `index`; `npm run check:conventions` passes, and step 2 showed the rules fire.
- [ ] No `PalettePane` or drag zone code is left under `ui/src/components/editor/` (grep `zoneAt`, `slotsForSubtree`).
- [ ] The tests in step 5 pass; `npx playwright test -c e2e/playwright.config.ts floor -g "editor|palette"` passes.
- [ ] By hand on the dev server: double-click slide 2, drop a `Text` on the right of its heading, press Done; slide 2
  on the stage shows two columns and the source holds the `<Row>`.
- [ ] `npm run check` exits 0 once at the end.
- [ ] Before and after shots named in the outcome note.
- [ ] End move `ready_for_deploy`.

## Owner steps

- `node cli.ts newspapper server` from vps-deploy, with brief 21.

## Owner decisions

- Asked 2026-12-02 (owner): "a dedicated editor view, like a modal view where the canvas is the main focus, enlarged
  [...] Maybe this one can also be a library-styled."
- Controller's calls (owner may overrule): the palette and all dragging leave the main screen (the main stage keeps
  click-to-select and gains double-click to open the view); props stay in the main inspector rather than a panel in
  the view; the view has no undo.
