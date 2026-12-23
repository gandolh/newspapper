# Task 61: An item goes thirty days after its feed dropped it

**Depends on:** none. Task 55 is built; this adds the next database step after its own.

**Builder:** Opus: a database step, and a purge that must not empty or flood the Reader.

**Before you start:** run `brief-board guide`.

Filed 2026-12-23 from the build of task 55. The fault was tried then: 60 read items older than 30 days, one answer
from the feed with half its entries, and the whole feed the day after. The code was read again before filing. Line
numbers are from that day.

## Context

One short answer from a feed can still bring old items back unread. A feed lists 60 items, all read, all stored more
than 30 days ago. One day it answers with 30 of them, because its server was half-way through a rebuild or it pages
its list. The other 30 count as dropped at once, and the purge that follows the same refresh deletes the ten of them
that aren't among the feed's newest 50. The next day the feed is whole again, and those ten come back as new, unread
items.

Since task 55 an item knows whether its feed still lists it: `recordListedItems`
(`core/src/storage/feed-items.ts:103`) sets `feed_items.listed` to 0 or 1 inside the transaction that stores a refresh
(`core/src/reader/refresh.ts:169`). The purge (`feed-items.ts:400-407`) deletes an item when `listed = 0` and
`fetched_at` is older than the retention days, except each source's newest 50. `fetched_at` is the day the item was
first stored, so for an old item the 30 days are over long before its feed drops it, and the drop itself is the
moment it goes.

## Decisions

All settled. None is open.

- **The days count from the day the feed dropped the item.** `feed_items` gets `unlisted_at`, a time or NULL.
  `recordListedItems` writes the refresh's time when an item goes from listed to not listed, and NULL when it is
  listed again. The purge deletes where `unlisted_at` is older than the retention days.
- **`listed` stays.** It is what the purge and the tests of task 55 read, and dropping a column is a second kind of
  step for no gain. `unlisted_at` is NULL exactly when `listed` is 1, and one test holds the two together.
- **The newest 50 of a source are kept as today,** whatever their dates.
- **The time comes from the caller.** `recordListedItems` takes the refresh's `fetchedAt`, the same value
  `insertFeedItems` gets, so one refresh writes one time and no test needs the clock.
- **The step, version 11:** add the column, then give every row that is not listed today `unlisted_at = fetched_at`.
  Such an item was already due under the old rule, so the first purge after the upgrade deletes what it would have
  deleted anyway, and nothing is kept longer by the upgrade alone. Rows that are listed get NULL.
- **The step copes with what task 55's step coped with:** a database without `feed_items`, and one that has the
  column already.
- **Old code on the upgraded database** ignores the new column, as it ignores `listed` before task 55. Try it, and
  write into `corpus/wiki/migrations.md` what its purge does there.
- **`READER_RETENTION_DAYS` keeps its name and its default of 30.** Its comment and `.env.example` say what the days
  now count from.
- **What a reader sees:** an item that its feed dropped stays in the list for up to 30 more days. Nothing else
  changes. Saved items are in `articles` and are not touched.

## Files you OWN

- `core/src/storage/feed-items.ts` (`recordListedItems`, `purgeFeedItems`, `PurgeOptions`), `feed-items.test.ts`
- `core/src/storage/db.ts` (the schema text, the step, the version), `db.test.ts`
- `core/src/reader/refresh.ts`: the one call, and `refresh.test.ts`
- `core/src/reader/config.ts` and `.env.example`: one comment each
- `corpus/wiki/data-reader.md`, `migrations.md`, `data.md`, `status.md`

## Files you must NOT touch

- `api/`, `ui/`, the Reader's list and its cursor
- `insertFeedItems`: an item's first `fetched_at` and its read state survive every refresh, as today

## What to do

1. Tests first, each seen to fail. In `refresh.test.ts`, with invented feeds and stored dates moved back, never the
   wall clock:
   - 60 read items older than 30 days, one answer with 30 of them, then the whole feed: nothing is deleted and
     nothing is unread;
   - the feed drops 30 for good: they are still there on day 29 after the drop and gone on day 31, except those among
     the newest 50;
   - an item dropped, listed again on day 20 and dropped again on day 25: its days count from day 25;
   - a 304, a failed and an empty answer change no `unlisted_at`;
   - two sources with the same addresses, one drops an item: the other source's row keeps NULL.
2. In `db.test.ts`: a version 10 database with listed and not listed rows upgrades to 11 with the values decided
   above, a second start changes no row, and the step passes on a database without the table and on one that has the
   column. A new version fails the expectations of version 10 and of the column list there: change those.
3. In `feed-items.test.ts`: after any `recordListedItems`, `unlisted_at IS NULL` exactly where `listed = 1`.
4. Add the column to the schema text and the step to `migrate`, with the version at 11.
5. Give `recordListedItems` the time and write the two updates. Change the purge's condition and its comment.
6. Pass `fetchedAt` at `refresh.ts:169`.
7. Try the upgrade on a database made by a server from before this change, with invented feeds: counts of items, read
   and saved before and after, the integrity check, and the old code on the upgraded file.
8. Bring the wiki pages along: the column and the two rules "Listed or not" and "Purged after each refresh" in
   `data-reader.md`, and the step in `migrations.md`.

## Acceptance

- The cases of steps 1 to 3 pass. No test compares with the wall clock.
- The purge tests of task 55 pass, changed only where they stored a date the new rule reads.
- The upgrade of step 7 changes no count, and a second start changes no row.
- `bash corpus/lint.sh` is clean. `npm run check` exits 0. Deploy step: `newspapper server`, the owner's.

## Outcome (2026-12-24)

Built in the commit that ends in `(brief 61)`.

- **The case above, before and after.** 60 read items stored on day 0, an answer with 30 of them on day 40, the whole feed
  on day 41. Before: ten deleted on day 40, ten back unread on day 41. Now: none deleted, none unread. When the feed drops
  the 30 for good, the ten that aren't among the newest 50 are there on day 70 and gone on day 71.
- **The step** gives an item that is not listed its `fetched_at`. A database without `feed_items` passes, and where the
  column is there already the step fills in only what is missing, and clears the day of a listed item.
- **The upgrade, on a throwaway database** made by the code before it, with 11 invented feeds: 638 items, 426 read, 16
  saved and 120 not listed, before and after, every other column the same, the integrity check clean. A second start
  changed no row. The first purge deleted the same items by the old rule and by the new one, on four different days (0 on
  day 26, 35 from day 31).
- **The way back.** The server before this one runs on the upgraded file, with the same list and counts, and its purge
  has the old fault: ten of 60 gone after half an answer. It writes `listed` without the day, so an item it drops has none,
  and one it lists again keeps an old one. The purge asks for both `listed = 0` and an old `unlisted_at`, so neither is
  deleted, and `recordListedItems` puts both right at the next answer with entries. The task didn't name this. Without it,
  an item that the old code dropped would have stayed for good.
- **Tests of task 55 that changed.** Where they stored a date the new rule reads: the purge tests give the drop a day, and
  the refresh tests look a day or two later. Three needed more than a date, because a purge right after a drop deletes
  nothing any more and they would have passed without checking anything: the empty and failed answers come twice, 31 days
  apart, the aborted refresh has items that are due, and the refresh that couldn't be stored is followed by a purge 31
  days later.
- **`corpus/wiki/modules-reader.md`** has the new argument of `recordListedItems`.
