# Brief 21: A drop on a block's side splits it into columns, and a drop on its top or bottom stacks it

**Depends on:** 19 (drop zones on every slide).

**Builder:** Opus. Tree edits with index arithmetic, the zone geometry and their tests.

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

Filed 2026-12-02 from the owner's asks of that day (briefs 18-25). Brief 22 then moves drag-and-drop into its own
editor view; this brief changes what a drop does, in today's drag code, so the rules are built and tested once.

## Context

The owner, 2026-12-02: "drag and drop has a flex-styled move. Like drag-and-drop on right part it splits the row in
two, etc."

**The layout model needs no change.** A post is already a flow tree: `Slide` and `Stack` lay their children out in a
column, `Row` in a row whose children each take an equal share (`asColumn` in
`core/src/wizard/components/structure.ts` gives each `flex: 1`), and `List` holds `Item`s. Position is never part
of the document: [decisions-authoring.md](../../wiki/decisions-authoring.md#flow-layout-with-stacks--never-absolute-positioning)
locked flow layout on 2026-08-27 and rejected absolute x/y. So there is nothing to migrate and no catalogue change;
that decision stands. A column split is a `Row`; a stacked pair inside a column is a `Stack`.

**What a drop does today.** `slotsForSubtree` (`ui/src/components/editor/preview/slots.ts`) offers, for every rendered
container that accepts the dragged type, a slot before and after each child, or one "inside" slot when it is empty.
`SlideCanvas.tsx:78-109` measures each slot as half of the child along the container's own axis (top and bottom
halves in a column, left and right in a row). `zoneAt` (`dragTypes.ts`) picks the deepest zone under the pointer, and
`endDrag` (`EditorIsland.tsx:247-263`) calls `insertComponent` or `moveNode` (`edits.ts`). So a drop can only insert
between siblings of an existing container. Dropping beside a heading to make two columns means typing a `<Row>` first.

## Decisions

All settled. None of them is open.

- **Each block has four edge zones.** A block is a rendered element whose parent is a `Slide`, `Stack` or `Row`. Its
  box splits into a left and a right band, each the outer 25% of its width (at least 12 screen pixels), and the middle
  split into a top half and a bottom half. The deepest block under the pointer wins, as today. This is the drop model
  of Notion's blocks, Gutenberg's columns and VS Code's editor-group split.
- **Along the parent's axis, a drop inserts.** In a column parent (`Slide`, `Stack`) the top and bottom zones insert
  before and after the block; in a `Row` the left and right zones do. That is today's behaviour, now on the new bands.
- **Across the parent's axis, a drop wraps.** In a column parent, the left or right zone replaces the block with a new
  `<Row>` holding the dropped block and the target, in that order for left and the reverse for right. In a `Row`, the
  top or bottom zone replaces the cell with a new `<Stack>` holding the two. The new container gets no props, so it
  takes the defaults. Both are dropped through `canContain` for the wrapper and both children.
- **At most three columns.** A `Row` with three children offers no left or right insert zones on its cells (the top
  and bottom wraps stay). A fourth column leaves under 300px a column on a 1080px slide with its padding, too narrow
  for headline sizes. The linter does not enforce it; a person can still type a fourth.
- **Items stay in their list.** An `Item` dragged offers only the before and after zones of other `Item`s in a `List`,
  as today; it is never wrapped. A non-`Item` dropped over a list item targets the `List` as the block.
- **No drop into itself.** A block offers no zones on itself or inside its own subtree.
- **A container emptied by a move tidies up.** After a move, the container the block left is replaced by its only
  child when it has one child left and no props, and removed when it has none left and no props. A container with a
  prop set (`size`, `align`) is kept: the prop is the author's. Only that one container is tidied; nothing else in the
  document is rewritten. Deleting a block from the inspector does not tidy, since a delete is explicit and a
  one-column `Row` renders the same as its child.
- **The indicator shows the result.** An insert shows today's 3px graphite line on the edge. A wrap tints the half of
  the block the new one will take (the right half for a right drop, the bottom half for a bottom drop) with today's
  `bg-wax/28` and draws the 3px line on the split.
- **Every result goes through the formatter**, as every visual edit does, so the source reads as typed.

## Files you OWN

- `ui/src/components/editor/preview/slots.ts` (targets and their kind), `ui/src/components/editor/dragTypes.ts`
  (`edgeAt` and the zone shape), `ui/src/components/editor/preview/SlideCanvas.tsx` (measuring and the indicator)
- `ui/src/components/editor/edits.ts` (a wrap edit, the tidy step, and the path the moved block ends at),
  `ui/src/components/editor/EditorIsland.tsx` (`endDrag` dispatch only)
- Their tests (`slots.test.ts`, `dragTypes.test.ts`, `edits.test.ts`)
- The closeout: the outcome note, `corpus/log.md`, `corpus/wiki/status.md`, `corpus/wiki/decisions-authoring.md` (an
  entry "A drop splits along the flow", under the flow-layout one), `corpus/wiki/design-components.md` (the drop
  indicator)

## Files you must NOT touch

- `core/` (the catalogue, the renderers, the linter).
- `PreviewPane.tsx`'s layout, `PalettePane.tsx`, `InspectorPane.tsx`.

## What to do

1. Read `slots.ts`, `dragTypes.ts`, `SlideCanvas.tsx`'s zone effect, `edits.ts` (`moveNode`, `movedPath`,
   `insertComponent`) and their tests before changing them.
2. Write the rules as pure functions first: the targets for a drag over a document, `edgeAt(rect, x, y)`, and one
   edit that applies a drop (insert or wrap, for a new component or a moved block) and returns the formatted source
   and the path to select.
3. Tests, each asserting the formatted source: right of a `Heading` in a `Slide` gives `<Row>` with the heading then
   the new block; left gives the reverse; bottom of a `Text` in a `Row` cell gives `<Stack>` in that cell; right of a
   `Row` cell inserts into the `Row`; a three-cell `Row` offers no side zones; an `Item` gets only list zones; moving
   one of two cells out of a propless `Row` leaves the other cell in the `Row`'s place; the same with `size="lg"` on the
   `Row` keeps the `Row`; a block offers no zone in its own subtree; `format(result) === result` for every case;
   `edgeAt` on a 400×100 box returns left at x=50, right at x=350, top at (200, 20), bottom at (200, 80).
4. Wire them into `SlideCanvas`'s measuring, the indicator and `endDrag`.
5. By hand on the dev server, at 1280: build a two-column slide from a heading and a palette `Text`, then a stacked
   pair in one column, then move a cell out and watch the `Row` go.

## Acceptance

- [ ] The tests in step 3 pass, and the existing `slots`, `dragTypes` and `edits` tests still pass.
- [ ] Step 5 done; the outcome note pastes the source of the two-column slide the drag produced.
- [ ] `npx playwright test -c e2e/playwright.config.ts floor -g editor` passes; `npm run check` exits 0 once at the end.
- [ ] End move `ready_for_deploy`.

## Owner steps

- `node cli.ts newspapper server` from vps-deploy. It can ship with brief 22.

## Owner decisions

- Asked 2026-12-02 (owner): "drag-and-drop on right part it splits the row in two, etc."
- Controller's calls (owner may overrule): at most three columns in a `Row`; a container emptied by a move unwraps
  unless it has props.

## Outcome (2026-12-02)

Built in two commits: cd7b11f holds the rules and their tests, 7977c42 the canvas, `endDrag` and the image picker.

The rules are pure functions. `dropZones` in `preview/slots.ts` lists every zone a drag offers on one slide. It keeps `slotsForSubtree` for the inserts and gives each one its edge from the parent's type. Then it adds the `Row` and `Stack` wraps, drops the side inserts on the cells of a three-cell `Row`, and drops every zone on the dragged block and inside it. `edgeAt` in `dragTypes.ts` splits a box into side bands of 25% (at least 12px) and a top and a bottom half between them. `applyDrop` in `edits.ts` applies an insert or a wrap, for a new component or a moved block. It then tidies the `Row` or `Stack` a move left, formats the source and returns the path of the dropped block.

By hand in Chromium at 1280, on the e2e stub's sample post. A palette `Text` dropped on the right band of slide 1's heading made this slide:

```
  <Slide>
    <Kicker>Transport</Kicker>
    <Row>
      <Heading size="xl">Trams run all night</Heading>
      <Text>A paragraph of body copy.</Text>
    </Row>
  </Slide>
```

A palette `Source` dropped on the lower half of that `Text` wrapped the cell in a `Stack`, the `Text` first. Then I dragged the heading cell to the top of the `Kicker`. The `Row` was left with one child and no props, so the `Stack` took its place:

```
  <Slide>
    <Heading size="xl">Trams run all night</Heading>
    <Kicker>Transport</Kicker>
    <Stack>
      <Text>A paragraph of body copy.</Text>
      <Source>Source name</Source>
    </Stack>
  </Slide>
```

The marks matched the result each time: the right half tinted with the line on the split, the bottom half tinted, then a line on the `Kicker`'s top edge. Dragging the `Kicker` and letting go over itself showed no mark and left the source alone. An `Image` dropped on a side opened the picker, and cancelling it left the source alone.

Deviations. The brief left some of the wiring open, so these are my calls:

- `EditorIsland.tsx` changed outside `endDrag` in three places. The preview gets the dragged block's path (`dragPath`), because the zones need it to skip the block's own subtree. The image picker's pending record can hold a drop, and its `onChoose` applies that drop with `applyDrop`. Without it, an `Image` dropped on a side would have turned into an insert.
- `PreviewPane.tsx` takes an optional `dragPath` and builds the zones with `dropZones`. Its layout did not change.
- Only a `Row` or a `Stack` is tidied. A `Slide` left with one block and a `List` left with one item stay as they are, because unwrapping either breaks the document. Tests pin both.
- The dragged block holds its own box through a `held` slot, so a drop over itself does nothing. Without it, the pointer fell through to the parent's zones and a short drag could pull a cell out of its `Row`. For the same reason the deepest block under the pointer holds its whole box. A side band on a three-cell `Row`'s cell offers nothing, instead of the `Row`'s own wrap, which would nest a fourth column.
- An insert shows the 3px line alone. Before, an insert also tinted half the block. Now only a wrap tints, and the two read differently.
- `edgeAt` takes an optional fourth argument, `"halves"`, for list items, which split into top and bottom only.
- `movedPath` is gone. `applyDrop` finds the dropped block in the edited tree by identity.
- The three-column rule is built as written. A cell can't be dragged to a new place inside a full `Row` either. The board asks the owner whether it should.

Checks run: `npx vitest run` on `slots.test.ts`, `dragTypes.test.ts` and `edits.test.ts` (68 tests, the old ones unchanged); `npx playwright test -c e2e/playwright.config.ts floor -g editor` (7 passed); `npm run check` exit 0 (1088 tests). Checks skipped: choosing an image after a side drop, because the stub has no uploads and only the cancel ran; `Item` drags and three-cell `Row`s in a browser, which have unit tests only.

Owner step: `node cli.ts newspapper server` from vps-deploy. It can ship with brief 22.
