# Task 54: A new feed is added once and read at once

**Depends on:** none. Task 40 changes `SourcesPanel.tsx` too, so not at the same time.

**Builder:** Sonnet: two answers of the server, one form, one queue rule.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by the second, deeper improvements sweep over the estate's repos. The code was read again before
filing. Line numbers are from that day.

## Context

Adding a feed that you already have tells you which one it is, and a new feed shows its items as soon as you add it.

- **A feed address that is already there** answers "Internal Server Error", when you add it and when you change
  another feed to it. `sources.rss_url` is unique in the database, and `api/src/features/sources/routes.ts:17-57` only
  knows the same id.
- **The id loses Romanian letters.** "Știri de probă" becomes `tiri-de-prob`, and a name in another alphabet becomes
  nothing, so the form stops at "ID is required" (`ui/src/components/reader/views/SourcesPanel.tsx:31-37`).
- **An id with `/`, `?` or `#` can't be managed.** The server takes it, and then Edit, Ping, the switch and Delete all
  fail, because the page puts the id in the address as it is.
- **A new feed stays "not fetched yet"** until the next background refresh, up to 30 minutes. Refresh doesn't always
  help: while another refresh runs, the request joins that one, which began before the feed was there, and ends with
  nothing new.

All were run on 2026-12-22 with made-up feeds.

## Decisions

All settled. None is open.

- **The server answers 409** with "This feed is already in your list as Ziarul de probă." The form shows it under the
  address. The same id keeps its own message under the id.
- **The id is made as `slugOf` in the CLI does it:** marks are taken off the letters first. With nothing left, it is
  made from the address's host.
- **A new id is lower case letters, digits and dashes.** Old ids stay, and the page encodes them, so they can be
  changed and deleted.
- **After "Add source" the page asks for a refresh of that one feed,** in the background, and the row shows how it
  went. The same after a changed address. A feed that is switched off isn't fetched.
- **A refresh joins a running one only when that one covers its feeds.** Otherwise it starts right after. Two
  refreshes still never run at once.

## Files you OWN

- `core/src/storage/sources.ts`, `core/src/reader/refresh.ts`, `api/src/features/sources/`,
  `ui/src/components/reader/views/SourcesPanel.tsx`, and their tests
- `corpus/wiki/api-reader.md`, the paragraph on refreshes

## Files you must NOT touch

- `cli/`, `core/src/scrape/`

## What to do

1. Test the two 409 answers, then the ids.
2. Test the refresh: a feed added while a slow one is fetched is fetched in its own turn, and two plain refreshes
   still share one run.
3. Build them.

## Acceptance

- Adding a known address and changing a feed to one both name the feed that has it.
- "Știri de probă" gives `stiri-de-proba`. A feed with the id `x/y` can be changed and deleted.
- A feed added while a refresh runs has its items when that refresh and its own are done.
- `npm run check` exits 0. Deploy step: `node cli.ts newspapper all`, the owner's.

## Outcome (2026-12-23)

Built in the commit that ends in `(brief 54)`.

- **The order of the two answers.** The address is looked at first, so adding the same feed again names it, also with
  the same id. The id's message is for a taken id with another address. Two tests in `sources.test.ts` changed for
  this: one now adds a taken id with a new address, and `rss_url is unique` expects the sentence, not SQLite's.
- **The id** is made in `ui/src/components/reader/views/sourceId.ts`. The form refuses a typed id that isn't lower
  case letters, digits and dashes, and so does `POST /api/sources`.
- **The queue.** A run covers a feed by its id and its address, so a changed address is fetched again after a run
  that began with the old one. Runs waiting are shared like the running one.
- **Seen on a throwaway server** with invented feeds on a local port (the copy allowed `127.0.0.1`). Two adds at once
  gave one 201, one 409 and one row. A feed added while a 15 s feed was fetched showed "fetching…", then its three
  items. The same address again showed the sentence under the address.
