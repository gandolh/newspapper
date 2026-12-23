# Task 57: A note already in the library stays

**Depends on:** none.

**Builder:** Sonnet: one page, with two requests that exist.

**Before you start:** run `brief-board guide`.

Filed 2026-12-23 from the build of task 50. Line numbers are from that day.

## Context

An item that is open in the Reader can be saved to the library elsewhere meanwhile, in another tab or on the phone. The
page still says "Save to library", because it goes by what the item said when it was opened
(`ui/src/components/reader/ReaderIsland.tsx:249-254`). The API then answers with the article that is there
(`core/src/storage/articles.ts:83-89`), and the page puts the note you typed over the stored one (lines 286-291).

## Decisions

All settled. None is open.

- **"Save to library" asks for the item again first** (`GET /api/reader/items/:id`, which has `saved` and `articleId`).
  If it was saved meanwhile, the form opens as "Edit note" with the stored note, and the row in the list is marked as
  saved.
- **If that request fails, the form opens as today.** The next rule still protects the note.
- **If saving answers with an article that has another note, nothing is replaced.** An empty stored note takes the typed
  one, as today. Otherwise the form stays open as "Edit note", with the stored note, an empty line and the typed text
  under it. The toast says: "This was already in your library, with a note. Yours is under it."
- **Saving that form replaces the note,** because now you have seen both.
- **The API doesn't change.** Both requests are there.

## Files you OWN

- `ui/src/components/reader/ReaderIsland.tsx`: `startSave` and `submitNote`
- `ui/src/components/reader/ReaderIsland.note.test.tsx`
- `corpus/wiki/api-reader.md`: one sentence

## Files you must NOT touch

- `api/`, `core/`, the Reader's list and its cursor

## What to do

1. Write the tests first. The stub in `ReaderIsland.note.test.tsx` has saved items only and needs one that isn't.
2. The question before the form opens, then the answer after saving. Keep the check on `openSeq`: another item may be
   open when the answer comes.

## Acceptance

- By hand, with two tabs on one item: save it with the note "first" in one tab, then press "Save to library" in the
  other. The form shows "first".
- The same with the form already open in the second tab and "second" typed: after saving, both are in the form, and the
  library still has "first". Saving again stores both.
- An item saved for the first time works as today, with a note and without one.
- The tests that are in `ReaderIsland.note.test.tsx` today pass unchanged.
- `npm run check` exits 0. Deploy step: `node cli.ts newspapper all`, the owner's.

## Outcome (2026-12-23)

Built in the commit ending (brief 57); page only, no API change.

- When another item is open by the time the save answers, no form can stay. The stored note is kept and a toast says
  "This was already in your library, with a note. Yours wasn't added." The brief had no words for this case.
- Tried by tests with a stubbed server, in both orders (the note first, then the save, and the save first).
