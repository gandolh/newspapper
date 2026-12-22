# Task 39: Reader text shows letters, not codes

**Depends on:** none.

**Builder:** Sonnet: one function.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by an improvements sweep over the estate's repos. The code was read again before filing. Line numbers
are from that day.

## Context

Feeds often write a letter as a code, such as `&icirc;` for "î". The reader's text and the keyword filter work on the
letter.

`stripHtml` in `core/src/scrape/body.ts:42-58` knows five named codes and the decimal ones. `&hellip;`, `&icirc;` and
`&#x219;` stay as they are, so a filter for "în" or "și" doesn't find the article. `&#128512;` becomes a wrong
character, and `&amp;lt;` is decoded twice. The text is stored that way (`core/src/storage/feed-items.ts:85`). Run in
Node on 2026-12-22.

## Decisions

All settled. None is open.

- **Use the `entities` package** after the tags are removed. The feed parser already installs it, so `core` names it
  as its own dependency at that version.
- **Stored articles are repaired once**, by a migration that computes the text again from the stored HTML.

## Files you OWN

- `core/src/scrape/body.ts`, `core/src/scrape/body.test.ts`, `core/package.json`, one migration

## Files you must NOT touch

- `core/src/storage/feed-items.ts`

## What to do

1. Add the five cases above to the test.
2. Replace the list of codes, then write the migration.

## Acceptance

- The cases read "…", "în", "și", the emoji and `&lt;`. A stored article with `&icirc;` is found by "în" after the
  migration.
- `npm run check` exits 0. Deploy step: `all`, the owner's.
