# Task 51: A slide says when its text doesn't fit

**Depends on:** none.

**Builder:** Opus: the preview and the render have to stay the same, pixel for pixel.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by the second, deeper improvements sweep over the estate's repos. The code was read again before
filing. Line numbers are from that day.

## Context

A word too long for its line goes on to the next one, and the editor marks a slide whose text runs off the bottom.

Today both are cut at the edge of the slide, in the picture you post, while the bar says "Compiles".
"Neconstituționalitate" in a heading of size `xl` loses its last letters. A web address in a quote, a list or a column
does the same. Nine sentences in `<Text size="lg">` push the source line off the slide. You only see it by looking
closely at a small preview.

`Slide` in `core/src/wizard/components/structure.ts:13-26` hides what is outside and sets no rule for long words.
Rendered in Chromium on 2026-12-22: the word reached 1334 px and the address 2871 px on a slide of 1080, and the text
2245 px. With `overflow-wrap: anywhere` on the slide the first two end at 1080, and all 16 sample slides give the same
pixels as before.

The Reader's list has the same gap: a title that is one long address makes the whole page scroll sideways on a phone.

## Decisions

All settled. None is open.

- **`overflow-wrap: anywhere` on the slide,** which all of its text inherits. Not `break-word`: that one doesn't let a
  column get narrower than its longest word.
- **No hyphen and no smaller text.** The app doesn't change what you wrote. You see the broken word and choose a
  shorter one or a smaller size.
- **The preview marks a slide that doesn't fit:** "Text cut off" next to its number, and in the preview's bar how many
  slides have it. It measures the drawn slide, after its fonts are loaded and after each change.
- **Render and Publish stay on.** It is a warning, like more than ten slides.
- **The Reader's titles wrap the same way,** in the list and over an open item.

## Files you OWN

- `core/src/wizard/components/structure.ts` and the compile tests
- `ui/src/components/editor/PreviewPane.tsx`, `ui/src/components/editor/preview/`, and their tests
- `ui/src/components/reader/ItemList.tsx` and `ReadingPane.tsx`, only the title's class

## Files you must NOT touch

- The themes, `core/src/templates/interpreter.ts`

## What to do

1. Render the samples in `core/src/wizard/samples.ts` and keep the pictures.
2. Add the rule and compare. The samples have no long words, so nothing may change.
3. Add the measure and the mark. Measure with text at the bottom edge too, so that a slide that just fits isn't
   marked.

## Acceptance

- The samples render the same pixels before and after.
- A long word, an address in a quote, in a list and in a column all end inside the slide, in the preview and in the
  JPEG.
- A slide with nine long sentences shows "Text cut off". With one sentence it doesn't.
- At 390 px wide the Reader doesn't scroll sideways with a title of 170 letters and no space.
- `npm run check` exits 0. Deploy step: `node cli.ts newspapper all`, the owner's.

## Outcome (2026-12-23)

Built as written, in the commit that ends in `(brief 51)`.

- **The samples.** All 16 slides in the three slide themes, rendered before and after in the same browser: 48 PNGs, 0 of
  55,987,200 pixels differ, and the 48 JPEGs have the same bytes.
- **The long words.** `long-words.test.ts` renders a word in a heading and an address in a quote, a list and a column,
  and finds no ink in the slide's right margin. `previewParity.chromium.test.ts` has the same four slides, so the preview
  breaks the words where the render does.
- **The mark** is `useCutSlides` in `ui/src/components/editor/preview/`. It follows the ink, not the line box: a line box
  over the edge can still show every letter. Text moved over the bottom edge one pixel at a time, in six kinds of text and
  at the three preview scales: the mark comes one step after the render first loses ink. That step is the 1px allowance,
  which keeps the preview's rounding from marking a slide that just fits.
- **Fonts.** It measures when a late font arrives. When the font doesn't load, it measures the text as it is drawn.
- **A screen reader** hears the count when it changes, not on each letter typed. The slide's number button is described by
  its mark.
- **The bar** of the preview takes a second line when its marks don't fit on one. At 1 : 8 the mark has no icon.
- **The Reader.** At 390 px a title of 170 letters made the page 1213 px wide, now 390. A browser spec guards it at 390 and
  1280.

Left as it is: a picture in a `<Stack>` or a `<Row>` can run off the bottom too, and nothing marks it. Two `xl` pictures
in a `<Stack>` end at 1331 of 1080. Directly in a `<Slide>` a picture gets smaller and stays inside. The full-screen
layout editor shows no mark either.
