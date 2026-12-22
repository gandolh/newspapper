# Task 41: A field does not zoom the page on an iPhone

**Depends on:** none.

**Builder:** Sonnet: one token.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by an improvements sweep over the estate's repos. The code was read again before filing. Line numbers
are from that day.

## Context

Safari on an iPhone zooms the page when a field's text is smaller than 16 px, and the person has to zoom out again
each time.

`ui/src/components/ui/fieldLooks.ts:4` gives every field `text-body`, which is 14 px (`ui/src/styles/index.css:177`).
Orangery, Almanac and Shelfmark already have a 16 px size for fields on a phone (`--text-input-phone`).

The markup editor (`ui/src/components/editor/SourcePane.tsx`) is a text field with a coloured copy of the text behind
it. Both have to change size together, or the letters and the colours come apart.

## Decisions

All settled. None is open.

- **A token `--text-input-phone: 16px`,** used below the phone breakpoint by every field, the markup editor included.
  On a desktop nothing changes.
- **The page's own zoom stays allowed.**

## Files you OWN

- `ui/src/components/ui/fieldLooks.ts`, `ui/src/styles/index.css`, `ui/src/components/editor/SourcePane.tsx`

## Files you must NOT touch

- The preview's fonts

## What to do

1. List every field that doesn't use `fieldLooks`.
2. Add the token and use it in all of them.

## Acceptance

- At 390 px wide every field computes to 16 px, and at 1280 px to 14 px. No field gets taller than its box.
- In the markup editor the colours lie under their letters in both sizes, on the first and on the hundredth line.
- `npm run check` exits 0. Deploy step: the UI, the owner's.
