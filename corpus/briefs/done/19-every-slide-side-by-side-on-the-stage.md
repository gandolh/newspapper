# Brief 19: Every slide sits side by side on the stage, labelled 1/3, 2/3, and the contact strip is gone

**Depends on:** 18 (same screen; it runs after it to keep the diffs apart).

**Builder:** Sonnet. One component's layout and state, plus a menu wrapper and two e2e specs.

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

Filed 2026-12-02 from the owner's asks of that day (briefs 18-25).

## Context

The owner, 2026-12-02: "I think we can drop the bottom bar of slide 1, slide 2, etc and put the slide on the canvas
next to each other and with a 1/2. 2/2."

`ui/src/components/editor/PreviewPane.tsx` draws the stage today as the Contact sheet redesign built it (brief 12,
2026-11-13):

- **One working slide.** `current` (line 105) is the slide holding the selection, else the one last `picked` on the
  strip. It renders at the largest of ½, ¼, ⅛ that fits the frame (`FACTORS`, line 15; `fit`, line 118), under a
  `1080 × 1080` leader, inside crop marks.
- **The slide tools** (lines 127-152, drawn at 208-232): a "Slide 2" label and a segmented control of four icon
  buttons that act on `current`: move earlier, move later, add after, delete. The head has an "Add slide" button
  (line 168) that appends. An empty post shows `EmptyState` "No slides yet" with "Add the first slide" (192-206).
- **The contact strip** (265-318), the "bottom bar" the owner means: every slide at 1:8 (`STRIP_SCALE`) captioned
  "Slide 1", "Slide 2". It only navigates: a click sets `picked` and selects the Slide node. Thumbnails take no
  gestures and no drop zones.
- **Drop zones** are measured for the working slide only (`currentSlots`, line 113).

So the strip itself holds no function beyond navigation. What needs a new home is everything built on "one working
slide": `picked`/`current`, the tools acting on it, the one slide's drop zones, and the scale picked for one frame.

This overrides an approved ruling. The owner approved ask 3 of the redesign on 2026-11-13: "one slide at working size
over a contact strip of every slide, instead of today's column of every slide at 1:4"
([design/estate-redesign/README.md](../../../design/estate-redesign/README.md)). It is recorded in
[design-components.md](../../wiki/design-components.md) §5 "The Stage and the Strip" and "The Fixed Scale Rule". The
owner's ask of 2026-12-02 wins.

## Decisions

All settled. None of them is open.

- **One row of slides.** The stage shows every slide left to right in document order, all at one scale, in one
  horizontal scroller with `scroll-snap-type: x proximity` and a snap point at each slide's start. Sideways is the
  carousel's own direction, and it is what the owner asked for ("next to each other").
- **The Fixed Scale Rule stays, applied to the row.** The scale is the largest of ½, ¼, ⅛ whose slide height fits the
  stage's height (width no longer limits it, since the row scrolls). A slide is never resampled.
- **The label.** Above each slide, left: `1/3`, `2/3`, in the galley mono at label size (`font-galley text-label`, the
  face of `1 : 4`). It is a button: a click selects that Slide node, as a thumbnail did. Its accessible name is
  "Slide 2 of 3". This label is app chrome, drawn beside the artwork. It is not the `PageCounter` component, which
  prints `2/3` into the image only where a post puts it.
- **The current slide** (the one holding the selection) keeps the strip's look: a 2px graphite frame round the slide
  and its label as a filled tab (`bg-graphite text-board`). With nothing selected no slide is current.
- **The slide tools move into a menu per slide.** Above each slide, right: one icon button (a new `more` icon, three
  dots, added to `ui/src/components/ui/Icon.tsx`) opening a menu: Move left, Move right, Add slide after, Delete
  slide. Move left is disabled on the first slide, Move right on the last. The menu is a Base UI Menu through a new
  `ui/src/components/ui/Menu.tsx` wrapper, as the base-ui skill's wrapper shows (keyboard and focus return come with
  it; Base UI imports stay in `components/ui/`, as `check-base-ui` rule 3 requires). "Left" and "right" replace
  "earlier" and "later" because the slides now lie left to right.
- **Adding a slide.** A tile after the last slide, the slide's size, with a dashed `graphite-tint` edge, the plus icon
  and "Add slide", appends one. It replaces the head's "Add slide" button and the empty stage's `EmptyState`: an empty
  post shows the tile alone.
- **The `1080 × 1080` leader** leaves the slides (one per slide is noise) and joins the stage head as a second mono
  mark beside `1 : 4`. Crop marks stay on every slide; the register targets stay in the stage's corners.
- **Following the selection.** When the selection moves to another slide (a click in the source, a node selected in the
  inspector's path), that slide scrolls into view: `scrollIntoView({ inline: "nearest", block: "nearest" })`, smooth
  unless reduced motion is on.
- **Drop zones on every slide.** `slotsForSubtree` runs per slide path and each `SlideCanvas` gets its own slots, so
  drag-and-drop works across slides. Brief 22 moves drag into the editor view later; until then it must keep working.
- **The phone (under 860px).** The Preview tab shows the same row. At 390 the ¼ scale (270px) fits and the next slide
  peeks at the right edge, as a carousel does. The bottom bar of places (the four destinations) is a different bar and
  stays.
- **Removed:** `picked`, `current`, `currentSlots`, `STRIP_SCALE`, the "All slides" group, the "Slide n" label, the
  segmented tools, and `NO_GESTURES`/`NO_ZONES` if nothing else uses them.

## Files you OWN

- `ui/src/components/editor/PreviewPane.tsx`, `ui/src/components/editor/preview/SlideCanvas.tsx` (only if the frame
  needs it), `ui/src/components/editor/EditorIsland.tsx` (the slide callbacks' wiring only)
- `ui/src/components/ui/Menu.tsx` (new), `ui/src/components/ui/index.ts`, `ui/src/components/ui/Icon.tsx` (the `more`
  icon)
- A test beside `PreviewPane.tsx` (new)
- `e2e/counts.spec.ts` (the editor's phone test), `e2e/shots.spec.ts` (`editor-slide-selected`)
- The text that describes the strip: `README.md` lines 14 and 25, `docs/making-a-post.md` lines 7 and 38. The images
  (`docs/images/editor.webp`, `docs/images/editing.gif`) and their alt text stay until brief 23 files their retake, so
  the pictures are taken once, after the editor stops changing.
- The closeout: the outcome note, `corpus/log.md`, `corpus/wiki/status.md`, `corpus/wiki/design-components.md` (§5 and
  the Fixed Scale Rule), one line under "The owner's decisions" in `design/estate-redesign/README.md` saying ask 3 was
  reopened on 2026-12-02 by this brief

## Files you must NOT touch

- `ui/src/components/editor/preview/TNodeView.tsx`, `slots.ts`, `dragTypes.ts` (brief 21 changes the drop rules).
- `InspectorPane.tsx`, `PalettePane.tsx`, the doc bar.
- The slide artwork: `core/`, the themes, `PageCounter`.

## What to do

1. Before shots: `SHOTS_DIR=<scratch folder outside the repo> npx playwright test -c e2e/playwright.config.ts shots -g
   editor`.
2. Add `Menu.tsx` and the `more` icon.
3. Rebuild the stage in `PreviewPane.tsx` as Decisions says. The callbacks `onAddSlide`, `onRemoveSlide` and
   `onNudgeSlide` keep their signatures; `onNudgeSlide(path, -1)` is Move left.
4. The test beside `PreviewPane.tsx`: three slides render three labels `1/3`, `2/3`, `3/3` and one Add slide tile; the
   first slide's menu has Move left disabled; choosing Delete slide on slide 2 calls `onRemoveSlide` with slide 2's
   path; a post with no slides shows only the tile.
5. Update `e2e/counts.spec.ts`: at 390×844 and 360×800, slide 1 is whole above the bottom bar of places and slide 2's
   label is in the row. Update `editor-slide-selected` in `e2e/shots.spec.ts` to click "Slide 2 of 3".
6. After shots, into a second folder. Also take one at 1280×800 light with five slides, to show the sideways scroll.

## Acceptance

- [ ] No "All slides", "Slide 1"-style caption, `STRIP_SCALE` or `picked` left in `ui/src` (grep).
- [ ] The test in step 4 passes; `npx playwright test -c e2e/playwright.config.ts counts floor -g editor` passes
  (the Floor's focus ring and narrow-width checks cover the new labels, menus and tile).
- [ ] By hand on the dev server: a click on a node in slide 3 frames slide 3; a cursor move in the source into slide 1
  scrolls slide 1 into view; Move right on slide 1 swaps it with slide 2 in the source; dragging a palette chip onto
  slide 2 inserts there.
- [ ] `npm run check` exits 0 once at the end.
- [ ] Before and after shots (1280×800 light, 390×844 dark, plus the five-slide shot) named in the outcome note.
- [ ] End move `ready_for_deploy`.

## Owner steps

- `node cli.ts newspapper server` from vps-deploy. It can ship with briefs 18 and 20.

## Owner decisions

- Asked 2026-12-02 (owner): "drop the bottom bar of slide 1, slide 2, etc and put the slide on the canvas next to each
  other and with a 1/2. 2/2." This reopens ask 3 of 2026-11-13.
- Controller's calls (owner may overrule): the slide tools go into a three-dot menu per slide rather than four icon
  buttons over every slide; the Add slide tile replaces the head's button; the `1080 × 1080` leader moves to the stage
  head.

## Outcome (2026-12-02)

Built as specified. The stage is one horizontal snap row of every slide at one scale (the largest of ½, ¼, ⅛ whose height fits). Labels `1/3` select a slide; a three-dot Base UI menu (new `ui/Menu.tsx`, `more` icon) holds Move left, Move right, Add slide after and Delete slide; a dashed tile appends. The `1080 × 1080` mark moved to the head. `picked`, `current`, `STRIP_SCALE`, the "All slides" group and the no-gesture thumbnails are gone. Drop zones are measured per slide. They are viewport rectangles taken when a drag starts, so scrolling the row mid-drag leaves them stale.

At 390 the scale is ¼ (270px) with the next slide peeking at the right. A follow-up fix gave the phone's Preview tab the Source tab's height rule in `EditorIsland.tsx`, so the stage fills down to the bottom bar of places (the first build left a band under it). The slide label and the three-dot button are 48px (`--target`) tall on the phone, 26px and 34px on desktop. The head row measures its own height, and the fit math subtracts it, so ¼ still fits at 390 and 360. `EditorIsland.tsx` is a deviation from the brief's wiring-only edit.

By hand in Chromium against the e2e stub: a click on slide 3's label framed it; a cursor move into slide 1 in the source scrolled it in (scrollLeft 564 to 0); Move right on slide 1 swapped it with slide 2 in the source; dragging the Text chip onto slide 2 inserted there. Shots in `corpus/verify/19/`: `before-` and `after-` (light 1280, dark 390) plus `after-five-slides-light-1280.png`. The README and `docs/making-a-post.md` text changed; their images wait for brief 23.

Owner step: `node cli.ts newspapper server` from vps-deploy. It can ship with briefs 18 and 20.
