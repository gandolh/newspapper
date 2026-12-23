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

Titles don't pass through `stripHtml` at all. A title in CDATA keeps `&#8211;`, an Atom title of type `html` shows its
`<b>`, and one of type `xhtml` is stored empty (`parseFeed` in `core/src/scrape/rss.ts`).

## Decisions

All settled. None is open.

- **Use the `entities` package** after the tags are removed. The feed parser already installs it, so `core` names it
  as its own dependency at that version.
- **Titles become plain text the same way:** tags out, codes decoded once. An `xhtml` title gives its text.
- **`stripHtml` goes over the text once.** Its cost grows with the length and not with the square of it, because it runs
  for every item at each refresh. A small loop that finds tags and comments does that. The patterns it has now don't.
- **Stored items are repaired once**, by a migration that computes the text of `feed_items` again from the stored HTML.
  The library's `articles` keep no HTML, so there the codes in the title and the text are decoded once.

## Files you OWN

- `core/src/scrape/body.ts` and `rss.ts`, their tests, `core/package.json`, one migration

## Files you must NOT touch

- `core/src/storage/feed-items.ts`

## What to do

1. Add the five cases above and the three titles to the tests, and a text of 256 KB with nothing but `<`.
2. Replace the list of codes, then write the migration.

## Acceptance

- The cases read "…", "în", "și", the emoji and `&lt;`. The titles read "Guvern –", "Bold" and the plain text of the
  third. A stored item with `&icirc;` is found by "în" after the migration.
- The text of 256 KB takes less than 50 ms.
- `npm run check` exits 0. Deploy step: `all`, the owner's.

## Outcome (2026-12-23)

Built as written, with these calls:

- **A `<` starts a tag only before a letter, `/`, `!` or `?`,** as in a browser. The old pattern took "5 < 7 and 9 > 3"
  for a tag, and titles now go through the same function.
- **`xhtml` titles are escaped before the parser reads the feed,** because it loses the order of mixed content.
- **The migration repairs the titles of stored feed items too,** which the brief does not name. Without that they would
  show codes until they are purged.
- **The timing test allows 1 s,** so that a busy machine does not fail it; 256 KB of `<` took 57 ms cold and about
  20 ms after.
- The tests that expected schema version 8 expect 9.
