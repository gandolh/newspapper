# Task 40: A failed load keeps the list you see

**Depends on:** none.

**Builder:** Sonnet: error states in three views.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by an improvements sweep over the estate's repos. The code was read again before filing. Line numbers
are from that day.

## Context

When the posts, their renders or the sources can't be loaded, Newspapper says so and keeps what it had.

- `ui/src/components/posts/PostsIsland.tsx:94` turns a failed `/api/renders` into an empty list. Every post then shows
  as "Not rendered", with Export and Publish off and no error. It runs after each render, publish and delete, so a
  right list is wiped.
- `PostsIsland.tsx:298-301` says "No posts yet" when the first load fails, with only a short message in the corner.
- `ui/src/components/reader/views/SourcesPanel.tsx:282-291` and `LibraryPanel.tsx:41,114` do the same.

## Decisions

All settled. None is open.

- **A failed load after a good one keeps the old data** and shows the message in the corner.
- **A failed first load shows an error with "Try again"** in place of the empty state, from one shared component.
- **The posts still show when only the renders failed.** Their state reads "unknown", and Export and Publish stay off.

## Files you OWN

- `ui/src/components/posts/PostsIsland.tsx`, `SourcesPanel.tsx`, `LibraryPanel.tsx`, one new component and their tests

## Files you must NOT touch

- `api/`

## What to do

1. Test each view with a failed first load, and with a failed second one.
2. Add the component and use it.

## Acceptance

- No view shows its empty text after a failed load, and "Try again" loads it.
- `npm run check` exits 0. Deploy step: the UI, the owner's.

## Outcome (2026-12-23)

Built as written, with these calls:

- **No new component.** `LoadError` from brief 48 is the shared one.
- **An empty list that was kept shows the error too.** After a good load with nothing to show, a failed one showed "No
  posts yet" again, which the Acceptance rules out.
- **`useToast` was fixed, outside the files listed.** `addToast` changed on every toast, so a load that depended on it
  ran again after each one, and a failed load toasted and reloaded without end. It now depends on the manager's `add`.
- **Only the newest request writes** in Posts and the library.
- **The sources load once,** so they have no "failed second load" to test.

`PostsIsland.tsx` is listed in the `verify-publish` model. Its publish and render steps did not change; the models and
replays gave their recorded results and the files were recorded again.
