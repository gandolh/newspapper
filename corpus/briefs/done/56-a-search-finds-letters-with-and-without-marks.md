# Task 56: A search finds "știri" when you type "stiri"

**Depends on:** none.

**Builder:** Sonnet: one function for the text, one small route, one empty state.

**Before you start:** run `brief-board guide`.

Filed 2026-12-23 from the owner's answer of that day: yes, "stiri" finds "știri". The two points after it are notes from
the build of task 50. Line numbers are from that day.

## Context

- **Search.** Posts, the library, the Reader and the feeds' keyword Search compare lower case letters and nothing more
  (`core/src/storage/text-match.ts:5-22`, `core/src/scrape/index.ts:47-58`). Many people type without marks, and "stiri"
  doesn't find "știri".
- **An empty library search says the wrong thing.** A search or a source with no result shows "Nothing saved yet", in a
  library that has articles (`ui/src/components/reader/views/LibraryPanel.tsx:118-122`).
- **The keyword chips on Posts know only the posts on the screen** (`ui/src/components/posts/PostsIsland.tsx:116-120`).
  A keyword of an older post has no chip until "Load more" brings that post, and choosing one chip takes others away.

## Decisions

All settled. None is open.

- **One function, `foldText`, in a new `core/src/util/fold.ts`, for both sides of the comparison.** So "știri" also finds
  "stiri". It makes the letters lower case and takes the marks off: `normalize("NFD")` without `\p{M}`.
- **It works letter by letter, on the letters outside ASCII only, and remembers each one.** Measured on 2026-12-23 with
  10,000 texts of 4 KB: 200 ms with lower case alone, 1,443 ms with the whole text normalized, 674 ms this way.
- **ș and ş, with a comma or a cedilla, both become s.** ł, đ and ß stay as they are: they have no mark to take off.
- **Only searches change.** The keyword chip is a filter by the exact name (`core/src/storage/posts.ts:133-139`) and stays
  so. Stored text isn't changed, and there is no migration.
- **With a search or a source chosen, the library says** "Nothing matches" and "Try another word or another source."
  Posts has the same title.
- **`GET /api/keywords` answers with the names of all keywords that a post has,** as a list of strings, sorted with
  `localeCompare`. `listKeywords` (`core/src/storage/keywords.ts:90-101`) has them, with the unused ones, which the route
  leaves out.
- **Posts asks for them together with the list,** as it asks for the renders. If that fails, the chips stay as they were
  and nothing is said: the list works without them.
- **The chosen keyword always has its chip,** also when its last post is gone, or nobody could take the filter off.

## Files you OWN

- `core/src/util/fold.ts` (new), `core/src/storage/text-match.ts`, `core/src/scrape/index.ts` (`countOccurrences`), their
  tests
- `api/src/features/posts/routes.ts`, `schemas.ts`, `routes.test.ts`
- `ui/src/components/posts/PostsIsland.tsx` and its test, `ui/src/components/reader/views/LibraryPanel.tsx`
- `e2e/fixtures.ts`: an answer for `/api/keywords`
- `corpus/wiki/decisions.md` (the keyword rule), `api.md`, `api-reader.md`, `modules-reader.md`
- `.claude/skills/verify-publish`: the recorded contents

## Files you must NOT touch

- `core/src/storage/feed-items.ts`: task 55 has it, and it gets the change through `text-match.ts`
- `core/src/storage/keywords.ts`: how a keyword is stored

## What to do

1. `foldText` with its test: ș, ş, Ț, â, é, text that is already taken apart (s and U+0326), ł.
2. The two places that compare text, then the route, then the two pages.
3. `PostsIsland.tsx` is one of the files `verify-publish` describes. Follow "When you change the code" in
   `.claude/skills/verify-publish/SKILL.md`: run `node vendor/house-style/bin/check-models.mjs run verify-publish`, then
   `sync verify-publish`.

## Acceptance

- On a local server with a post titled "Știri din Țara Bârsei": "stiri", "ȘTIRI", "tara barsei" and "știri" each find it
  in Posts. The same with an article in the library and an item in the Reader.
- With 10,000 made-up articles of 4 KB, a library search answers within 1.5 seconds on the laptop. Write the number down.
- With 150 posts and a keyword only on the oldest, its chip is there before "Load more", and choosing it shows the post.
- An empty library still says "Nothing saved yet".
- `npm run check` exits 0. Deploy step: `node cli.ts newspapper all`, the owner's.

## Outcome (2026-12-23)

Built as written, in the commit ending (brief 56). No schema step.

- Search of 2,000 invented posts of 4 KB with no hit: 48 ms before, 133 ms after (median of 5, on the laptop). A library
  search of 10,000 articles of 4 KB with no hit: 232 ms before, 601 ms after, within the 1.5 s of the acceptance.
- `fata` and `față` are one word now: either finds both.
- Two tests that said `stirea` finds nothing now say it finds the marked title: the brief changes that rule.
