# Task 50: The lists show everything you kept

**Depends on:** none. Task 40 changes `PostsIsland.tsx` and `LibraryPanel.tsx` too, so not at the same time.

**Builder:** Opus: the note, the two lists and their search meet in five places.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by the second, deeper improvements sweep over the estate's repos. The code was read again before
filing. Line numbers are from that day.

## Context

Posts, the library and the image picker show everything you have, and their search finds it.

- **A note is lost.** Once a source has more than 100 saved articles, "Edit note" on an older one opens an empty box
  and marks the item as not saved. What you type then replaces the old note. `startSave` in
  `ui/src/components/reader/ReaderIsland.tsx:257-281` looks for the article in the newest 100 of the library, doesn't
  find it and takes it for deleted.
- **The lists stop.** Posts and the library show the newest 100 and the image picker the newest 200, and nothing says
  that there are more (`core/src/storage/posts.ts:138`, `core/src/storage/articles.ts:140`,
  `ui/src/components/editor/ImagePicker.tsx:36`).
- **Search misses capitals with a mark.** In the library "știrea" doesn't find "Știrea", because SQLite's `LIKE` only
  knows the case of A to Z. The Reader's filter had the same fault and has its own function for it.
- **An older answer wins.** The library asks at each letter and shows whichever answer comes last. With "bug" in the
  box, the list showed the results for "bu", five times out of five with a slow first answer. Posts has the same gap
  behind its wait of 200 ms.

All four were seen on 2026-12-22 with made-up data.

## Decisions

All settled. None is open.

- **`GET /api/articles/:id` answers with one article,** or 404. "Edit note" asks for that one. Only a 404 means that
  the article was deleted.
- **"Load more" under each of the three lists,** as the Reader has. The page asks for the same list again, 100 longer
  and one row extra, and the extra row says whether there is more. Deleting a row while you scroll can't skip one that
  way.
- **One way to compare text.** `np_lower` and its setup move out of `feed-items.ts` into a file of their own, and the
  search in `posts.ts` and `articles.ts` uses them. `%` and `_` become plain characters there, as in the Reader.
- **"stiri" still doesn't find "știri".** That is the Reader's rule today, and the owner has the question.
- **An answer to an older question is dropped,** in Posts and in the library. The library waits 200 ms after the last
  letter, as Posts does.

## Files you OWN

- `core/src/storage/posts.ts`, `articles.ts` and `feed-items.ts`, one new file beside them, and their tests
- `api/src/features/articles/` and its tests
- `ui/src/components/reader/ReaderIsland.tsx`, only `startSave`
- `ui/src/components/reader/views/LibraryPanel.tsx`, `ui/src/components/posts/PostsIsland.tsx`,
  `ui/src/components/editor/ImagePicker.tsx`, and their tests
- `corpus/wiki/api.md` and `api-reader.md`

## Files you must NOT touch

- The Reader's own list and its cursor

## What to do

1. Test the note first: 101 saved articles of one source, then "Edit note" on the oldest.
2. Move the text function, then change the two queries.
3. Write one small hook for "Load more" and the late answer, and use it in the three lists.

## Acceptance

- "Edit note" on the oldest of 130 articles shows its note.
- With 130 posts, 130 articles and 230 pictures, each list reaches the last one.
- "știrea" finds "Știrea" in Posts and in the library, and "50%" finds only texts with "50%".
- A slow answer to "bu" doesn't replace the answer to "bug".
- `npm run check` exits 0. Deploy step: `node cli.ts newspapper all`, the owner's.
