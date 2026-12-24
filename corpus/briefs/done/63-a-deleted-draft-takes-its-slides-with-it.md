# Task 63: A deleted draft takes its slides with it

**Depends on:** none.

**Builder:** Opus: it deletes files, while a publish, an export or a render of the same post may be under way.

**Before you start:** run `brief-board guide`.

Filed 2026-12-24 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

Deleting a post leaves its rendered slides in the output folder. The rows that named those folders go with the post,
so nothing
ever finds the folders again and they take up space for good.

`DELETE /api/posts/:id` (`api/src/features/posts/routes.ts:161-170`) calls `removePost`
(`core/src/storage/posts.ts:223-228`),
which deletes the post's row, and its `renders` rows go by cascade. `removeOldRenders`
(`core/src/render/old-renders.ts:35-56`)
removes folders after a new render, and it works from the rows. Seen by the builder of brief 59, read again in the
code, not run.

A render that is running has a folder before it has a row. When its post is deleted meanwhile, `recordRender`
(`api/src/features/renders/render.ts:161`) is refused by the foreign key, and that folder stays too.

## Decisions

All settled. None is open.

- **The post is deleted as today,** with the same answer, the same dialog and no new question. A folder that can't be
  removed
  never stops the delete: the log says which one stayed and why.
- **A draft's folders go, a published post's stay.** The status is read in the same step that deletes the row.
  Deleting a
  published post does exactly what it does today.
- **The row goes first, then the folders.** A delete that the database refuses has then removed no file. A server that
  dies in
  between leaves what is left today.
- **Only the deleted post's own folders,** each through the check that brief 59 uses: a real folder, directly in the
  output
  folder, that no row left in the database names. The check moves into one function that both callers use.
- **A folder that Publish or Export is using goes when that use ends.** `whileInUse`
  (`core/src/render/old-renders.ts:10-19`) already
  knows when the last use is over. The delete doesn't wait for it.
- **A render that ends after its post was deleted removes the folder it made itself.** The person sees the same error
  as today.
- **The folders and rows from before stay as they are.** Nothing runs at a start, nothing looks for folders without a
  row, and no
  row of another post is touched. A folder without a row can belong to a render that is running.
- **No change of the schema.**

## Files you OWN

- `core/src/render/old-renders.ts`, `core/src/render/old-renders.test.ts`, `core/src/render/index.ts` (one export)
- `api/src/features/posts/routes.ts`, `api/src/features/posts/routes.test.ts`
- `api/src/features/renders/render.ts`, `api/src/features/renders/render.replay.test.ts`
- `.claude/skills/verify-publish/`, only what the model's run and `sync` need
- `corpus/wiki/api.md`, `corpus/wiki/api-renders.md`, `corpus/wiki/data.md` ("Output directory"),
  `corpus/wiki/modules.md`

## Files you must NOT touch

- `core/src/storage/posts.ts`, `core/src/storage/db.ts`, `core/src/publish/index.ts`, `ui/`
- The repo's own data, uploads and output folders. Every test and try uses a temporary place.

## What to do

1. Tests first, on folders in a temporary place: a draft with two renders, a published post with two, a folder that
   another post's
   row names too, a link in place of a folder, a row that names a place outside the output folder, a folder that can't
be removed.
2. The shared check, then one function that takes the deleted post's renders and removes their folders.
3. The route: read the post's renders, delete the post, remove the folders.
4. Two replays on the real code: a delete while a publish waits between two slides, and a delete while a render runs.
5. The checked model has one post and no delete, and it gets none: its rules are about a post that is there. Run it as
   `.claude/skills/verify-publish/SKILL.md` says, then `sync`, because the files it covers changed.

## Acceptance

- On a throwaway server with invented posts: deleting a rendered draft leaves no folder of it, deleting a published
  post leaves its
  folders, and every other folder and row is the same before and after (a list with checksums, made before and after).
- A folder without a row that was there before the delete is still there after it.
- A publish and an export that were under way when the post was deleted end as they do today, and the folder is gone
  after them.
- The tests already in `core/src/render/old-renders.test.ts` and the existing replays pass unchanged, and
  `node vendor/house-style/bin/check-models.mjs run verify-publish` gives every recorded result.
- `npm run check` exits 0.

## Outcome (2026-12-25)

Built in the commit that ends in `(brief 63)`.

- **As decided**, with the check in one function, `removeRenderFolder`, that both removals and the render route use.
- **One thing more than the task named: a folder that a running render has made stays.** It has no row yet, and it can
  have the name of a folder that somebody removed by hand while its row stayed. Deleting the post of that old row took the
  folder away from the other post's render. A render now says which folder it made (`onFolder`, one option more in
  `renderSlides`), and it is held until its row is there. `removeOldRenders` had the same gap and is covered too.
- **Two deleted posts can name one folder.** It goes when the last use of it ends, whichever row the use began from.
- **A folder that couldn't go is not tried again**, because no row names it any more. The log has its name.
- **Tried on a throwaway server** with invented posts and real slides. A rendered draft left no folder; the 16 other
  files, by checksum, and every other row were the same, a folder without a row among them. A published post left both of
  its folders. Four deletes between 0 and 500 ms into a publish of eight slides: the publish answered 404 "Post not
  found" as before, and the folder was gone after it. 25 deletes beside 100 exports: 99 files were whole, one export came
  after its delete and got 404, and no folder was left. A delete during a render of six slides: the usual error, and no
  folder. A link, a place outside, a locked folder and one that another row names all stayed, each with a line in the log.
- **The model** gives its 28 recorded results before and after.
- `core/src/render/render.test.ts` has one test more, for `onFolder`.
