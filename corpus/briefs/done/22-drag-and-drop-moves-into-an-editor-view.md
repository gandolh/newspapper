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


## Outcome (2026-12-03)

Built in seven commits: 64cc72e moves the drag code into the folder behind the two rules, 51aee9d builds the view and takes drag off the main stage, dc6669c lets a cell reorder inside its own full `Row`, 70ce0f1 places the block bar and layers the view under the image picker, 96afe1a updates the Floor and the shots, 04b1d14 and 71de74c steady the Floor's Tab walk (below).

The view is `ui/src/components/layout-editor/`. `index.ts` exports `LayoutEditor` and `LayoutEditorProps`; the props are the brief's plus `selection` (the host's selected path), which the brief's list left out though the view opens "with the clicked block selected". `PalettePane.tsx`, `dragTypes.ts` and `slots.ts` moved unchanged with their tests in 64cc72e (later commits gave the palette its phone row and `slots.ts` the reorder exception), and `applyDrop` moved out of `edits.ts` into `drop.ts` with its tests (the drop half of `edits.test.ts`): it needed `canContain` and `SlotDescriptor` from `slots.ts`, and leaving it in `edits.ts` would have made `edits.ts` import the folder's insides and closed a cycle. `writeProp` in `edits.ts` is now exported for it. The zone measuring and the drop mark left `SlideCanvas.tsx` for `measure.ts` and `DropMark.tsx`; `SlideCanvas` keeps the rendering and hands its node registry out through a `nodes` ref. `TNodeView` takes `gestures.drag` (absent on the main stage, so nodes there neither drag nor block a swipe) and `gestures.onOpen` for the double-click. The full-screen dialog is a sibling wrapper, `ui/FullScreenDialog.tsx`.

The two rules in `.dependency-cruiser.cjs` are `layout-editor-imports-its-list` and `layout-editor-through-index`. Step 2's probe: a stub `index.ts` importing `@/lib/api` and an `editor/probe.ts` importing `layout-editor/inner` gave `error layout-editor-imports-its-list: ui/src/components/layout-editor/index.ts → ui/src/lib/api.ts` and `error layout-editor-through-index: ui/src/components/editor/probe.ts → ui/src/components/layout-editor/inner.ts`, and the preset's `no-circular` still fired beside them; with the probes removed it was clean. The folder's tests are exempt from the first rule and use the app's starter and theme.

Controller rulings. A cell moves to a new place inside its own full `Row`; a new block, a block from outside the `Row` and a block nested deeper in one of its cells still get no side inserts (tests in `slots.test.ts` and `drop.test.ts`). Stale zones: the zones are measured against the canvas when a drag starts and again on every scroll during it (a capture-phase `scroll` listener on the document, removed when the drag ends). Recorded hand check in Chromium on the e2e stub at 844×390, where the stage scrolls (scrollHeight 294, clientHeight 201): the pointer on the lower half of slide 2's heading, a wheel of 60 moved `scrollTop` from 0 to 60 and put the `List` under the pointer; the mark moved to the `List` and the `Text` landed after it. With the listener removed as a control, the mark stayed on the heading and the `Text` landed after the heading.

By hand on the dev server, against the real API with a scratch database and account, at 1280×800: a new post, a double-click on slide 2's heading opened the view titled `2/2`, a palette `Text` dropped on the heading's right band showed the right-half tint, and after Done slide 2 on the stage showed two columns side by side and the source held:

```
  <Slide>
    <Row>
      <Heading>The second slide</Heading>
      <Text>A paragraph of body copy.</Text>
    </Row>
```

The autosave created the post, and its saved markup held the `<Row>`. An `Image` from the view's palette opened the picker over the view; uploading an image put `<Image src="…" />` at the end of slide 1, selected. On the stub, a press inside the picker left both dialogs open and Esc closed only the picker.

Deviations: `edits.ts` and `edits.test.ts` changed (the drop half moved out, `writeProp` exported), though they are not in the brief's list. Prev and next also select the shown Slide, so a click-to-insert and the stage behind follow the slide. Delete and Backspace both delete a selected block, as the Mac's delete key sends Backspace. The view sits on the overlay layer so the image picker's backdrop dims it. The view has no backdrop and ignores outside presses (`disablePointerDismissal`); it fills the screen, and a press there is a canvas press. Click-to-insert with nothing selected in the shown slide adds to the end of the shown slide, not the post's last slide. The chips take `phone:touch-pan-x`, so a sideways swipe scrolls the phone's palette row and a drag up still starts a drag. The cell reorder changes a drop rule brief 21 settled, on the controller's ruling. The Floor's walk change (wait out the guard, a repeat stop ends the walk, a dialog screen fails when focus leaves it) applies to every screen it walks. The `editor-image-picker` shot now opens the picker from the view. `previewParity.chromium.test.ts`, `ui/index.ts`, `decisions-authoring.md` and `corpus/index.md` changed outside the brief's list: the canvas's new props, the new wrapper's export, the reorder rule, the regenerated catalog.

Checks: the moved tests pass from their new place (42 drop and edit tests before and after the split); `LayoutEditor.test.tsx` (2/3 and Next, Delete from the bar and the key, no delete on the Slide, `Image` awaiting `requestImage` with nothing inserted on null and an insert on a ref, no close while the request is open); `PreviewPane.test.tsx` (Edit layout, click selects, double-click opens, nothing drags); `npx playwright test -c e2e/playwright.config.ts floor -g "editor|palette"` 15 passed (7 before; the view joined the focus, motion and width walks). The whole `floor.spec.ts` file, 45 passed, after the last change. `npm run check` exit 0 (1100 tests) after the last change. Earlier gate runs failed three times only on `base-urls.test.ts` ("post links stay inside the app") timing out at 5 s under load 11 to 17, and the pre-brief tree at f26e696 failed the same test the same way.

The Floor's Tab walk. One whole-file run failed the `editor-layout` walk once. Base UI's focus guard (`span[data-base-ui-focus-guard]`) passes focus on in a `requestAnimationFrame`. The walk read `activeElement` inside that frame and counted the guard as a stop with no ring; a Tab pressed inside it passes out to the page. A probe saw the same with the reader's key legend `Modal` (focus reached the page's links in every run). With a two-frame wait after each Tab, neither dialog let focus out, in three runs each. So the trap holds and the test was too fast. 04b1d14 makes the walk wait two frames and fail when a dialog screen's walk leaves `[role=dialog]`. As a control, with the wait removed, the `editor-layout` walk failed 4 of 6 with `escaped: ["span "]`. Then every walk five times over four workers, 30 of 30.

Touch, at 390 with `hasTouch`, through CDP touch events on the e2e stub. A drag from the `Text` chip up onto the heading showed a drop mark mid-drag and added a block (slide nodes 3 to 4). A sideways swipe on the `Heading` chip scrolled the palette row (`scrollLeft` 0 to 201), with no mark and no insert. A touch drop on the slide's empty area shows no mark, as with a mouse: zones sit on blocks.

Shots in `corpus/verify/22/`: `before-editor-light-1280.png`, `before-editor-dark-390.png`, `after-editor-light-1280.png`, `after-editor-dark-390.png`, `after-editor-layout-light-1280.png`, `after-editor-layout-dark-390.png`, `after-editor-image-picker-light-1280.png`.

Left for later, outside this brief's files (the starter lines are a question on the ticket): the starter's lines "build it with the palette on the right" and "Drag a component from the palette into a slide" (`ui/src/components/editor/starter.ts:22,28`), `docs/making-a-post.md` lines 7 and 38, the README image's alt text and `CLAUDE.md` line 13 still put the palette on the main screen; the images wait for brief 23's retake.

Owner step: `node cli.ts newspapper server` from vps-deploy. It ships with briefs 18 to 21, all still Ready for deploy on 2026-12-03.
