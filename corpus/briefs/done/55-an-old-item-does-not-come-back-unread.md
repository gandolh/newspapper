# Task 55: An old item doesn't come back unread

**Depends on:** 49: this adds a database step.

**Builder:** Opus: a database step and a purge that must not empty or flood the Reader.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by the second, deeper improvements sweep over the estate's repos. The code was read again before
filing. Line numbers are from that day.

## Context

An item you read stays read for as long as its feed lists it.

The Reader deletes items it stored more than 30 days ago, except the newest 50 of each feed. A blog that lists all of
its posts, more than 50 of them, still has the deleted ones in its feed. The next refresh finds them, stores them
again and shows them as unread. It happens again every month. Items without a date also go back to the top of the
list, because they are dated by the refresh that brought them.

`purgeFeedItems` (`core/src/storage/feed-items.ts:390-411`) goes by the day an item was stored and doesn't ask whether
the feed still has it. Run on 2026-12-22 with a feed of 60 entries that never changes, all read: on day 31 ten were
deleted, and on day 32 the same ten were back, unread.

## Decisions

All settled. None is open.

- **An item remembers whether its feed still lists it:** `listed` in `feed_items`, 1 for the rows that exist. A
  refresh that got the feed sets it to 0 for the source and to 1 for what the feed holds, in the transaction that
  stores the new items.
- **The purge deletes only items that are no longer listed.** The 30 days and the newest 50 stay as they are.
- **A 304 and a failed refresh change nothing.**
- **An empty feed changes nothing either.** A feed that comes back empty for a day is a fault more often than a wish.
- **Read state is never touched by a refresh.**

## Files you OWN

- `core/src/storage/feed-items.ts`, `core/src/storage/db.ts` (one step), `core/src/reader/refresh.ts`, and their tests
- `corpus/wiki/data-reader.md` and `migrations.md`

## Files you must NOT touch

- `api/`, `ui/`

## What to do

1. Turn the run above into a test: 60 entries, all read, refreshes on day 0, 1, 31, 32 and 63.
2. Add the step and the two updates.
3. Test an entry that leaves the feed: it is gone 30 days after it was stored, when 50 newer ones are there.

## Acceptance

- In the test nothing is unread after day 0.
- A feed that drops its entries shrinks to its newest 50 after 30 days, as today.
- An upgraded database keeps every item and its read state.
- `npm run check` exits 0. Deploy step: `node cli.ts newspapper server`, the owner's.

## Outcome (2026-12-23)

Built in the commit that ends in `(brief 55)`.

- **The step** is version 10: `feed_items` gains `listed`, 1 for the rows that exist.
- **The two updates** are `recordListedItems` in `core/src/storage/feed-items.ts`. They write only the rows whose state
  changes, so a feed that is the same as last time writes nothing. A feed whose entries have no usable address counts
  as empty.
- **The upgrade, on a copy** of a database made by the code before it, with 11 invented feeds: 603 items, 402 read and
  14 saved, before and after, and every other column and table the same. A second start changed nothing.
- **The way back.** The code before this one runs on the upgraded database: same list, and it refreshes, marks, saves
  and stores. Its purge deletes listed items again. Going forward again needs no step.
- **Tests changed on purpose.** The purge tests insert items and then have the feed drop them, since a listed item isn't
  deleted any more. "purges after each refresh" used a source that is switched off; it uses one that is refreshed now.
- **What still comes back unread.** An item that left its feed, was deleted and is listed again later. The 30 days
  count from the day it was stored, so one answer with half the entries is enough once the items are older than that:
  tried with 60 read items, a half answer on day 40 deleted ten, and the whole feed on day 41 brought them back
  unread. A half answer in the first 30 days deletes nothing when the feed is whole again before they end. Items the
  old purge deleted just before the deploy come back once more.
- **`.env.example`, `core/src/reader/config.ts`:** one comment each, since both said an item goes by its age alone.
