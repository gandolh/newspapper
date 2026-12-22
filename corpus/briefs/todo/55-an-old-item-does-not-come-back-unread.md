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
