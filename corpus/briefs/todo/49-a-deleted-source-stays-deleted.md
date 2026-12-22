# Task 49: A deleted source stays deleted

**Depends on:** none. Build it before tasks 39, 42 and 44: each adds a database step, and each such step brings the
deleted sources back.

**Builder:** Sonnet: one condition and its test.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by the second, deeper improvements sweep over the estate's repos. The code was read again before
filing. Line numbers are from that day.

## Context

A source you deleted from the Reader stays deleted, whatever the next version of the app does to its database.

The app comes with a list of six first sources in `data/sources.json`. The wiki says it is read once. In fact
`migrate` in `core/src/storage/db.ts:320-337` reads it after every step of the database, so a deploy with a new step
puts back each first source you had deleted, turned on, and its items fill the Reader again. Three tasks that wait to
be built add such a step.

Seen on 2026-12-22 with made-up data: all six sources deleted, the database set one version back, the app started
again, and all six were there and enabled. No test covers the reading of the list: with it switched off, every test
still passes.

## Decisions

All settled. None is open.

- **The list is read only when the database is new, or older than version 3.** Version 3 made the `sources` table, so
  a database from before it has no list of its own.
- **Nothing is deleted for the owner.** Sources that an earlier step brought back stay until the owner deletes them.
- **`data/sources.json` and its place in the image stay as they are.**

## Files you OWN

- `core/src/storage/db.ts`, only `migrate`, and `core/src/storage/db.test.ts`
- `corpus/wiki/data-reader.md` and `corpus/wiki/migrations.md`, one sentence each

## Files you must NOT touch

- The steps themselves, `data/sources.json`

## What to do

1. Write three tests on the default path: a new database gets the list, a version 5 database with one source deleted
   doesn't get it back, a version 2 database gets the list.
2. Move the call.

## Acceptance

- The three tests pass, and the second one fails on today's code.
- `npm run check` exits 0. Deploy step: `node cli.ts newspapper server`, the owner's.
