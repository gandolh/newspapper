# Task 59: A new render removes the older ones

**Depends on:** 52 and 53, which change `api/src/features/renders/render.ts` too.

**Builder:** Opus: it deletes files while Publish and Export may be using them, and the checked model changes with it.

**Before you start:** run `brief-board guide`.

Filed 2026-12-23 from the owner's answer of that day: a new render removes the older ones, and the published one stays.
Line numbers are from that day.

## Context

Every render makes a folder of its own (`core/src/render/output.ts:48-63`) and a row in `renders`. Only the folder of a
render that failed is ever removed (`core/src/render/index.ts:85-88`). The page, Export and Publish use the newest render
of a post (`latestRender`, `core/src/storage/renders.ts:72-80`), so the older ones take up space and nobody sees them.
`removeRender` (116-121) deletes a row and is used by its test only.

## Decisions

All settled. None is open.

- **When a render has ended, the post's older renders go.** It happens after the answer was sent and still in the post's
  turn (`inTurn`, `render.ts:39-48`), so the person doesn't wait and no other render of that post is under way.
- **Three stay:** the newest, the published one, and one that Publish or Export ZIP is using at that moment.
- **The published one is found without a new column.** While the post is published: among its renders with
  `optimized = 1`, the one first in `ORDER BY (created_at <= published_at) DESC, id DESC`. A later publish that was
  refused leaves a render that is newer than `published_at`, and this order passes over it. A post that is a draft again
  has no published one.
- **One in use is held in memory.** `publishPost` and the export run their work through one function that remembers the
  render's id until it ends. The API is one process, so memory is enough.
- **The folder goes first, then the row.** When the folder can't be removed, the row stays and the next render tries
  again. The log says so, and the render still counts as done.
- **Only a folder that lies directly in the output folder is deleted.** For a row that names another place, both stay.
- **Renders from before this go with the next render of their post.** Nothing runs at the start.
- **A Posts page that is open may miss a picture until it is loaded again.** That is accepted.

## Files you OWN

- `core/src/render/old-renders.ts` (new) with its test, `core/src/storage/renders.ts` and `index.ts` if a query is needed
- `core/src/publish/index.ts`: the render is held while it is published
- `api/src/features/renders/render.ts`: the call after a render, and the export
- `render.replay.test.ts`, `publish.replay.test.ts`
- `.claude/skills/verify-publish/`: `Publishing.tla`, its configs and `SKILL.md`
- `corpus/wiki/api-renders.md`, `data.md` ("Output directory" and `renders`)

## Files you must NOT touch

- `core/src/render/output.ts`, `core/src/publish/optimize.ts`, `core/src/storage/posts.ts`, `ui/`

## What to do

1. The model first. `Publishing.tla` gets the removal as one action after a render, and a rule: the published slides
   exist. Show that it breaks without the held render, and keep that config as the skill asks.
2. The new file and its test, on folders in a temporary place.
3. The two calls, then a replay on the real code: a publish that waits between two slides while a render of the same post
   ends.
4. Run `node vendor/house-style/bin/check-models.mjs run verify-publish`, then `sync verify-publish`.

## Acceptance

- On a local server, render a post three times: one folder and one row are left, and Export ZIP has the newest slides.
- Publish it, change the text, render twice: the published folder and the newest one are left. Unpublish and render: one
  is left.
- A render of another post removes nothing of this one.
- With an old folder that can't be deleted, the render ends well, the row stays and the log has a line.
- The existing replays pass unchanged, and `check-models.mjs run verify-publish` gives every recorded result.
- `npm run check` exits 0. Deploy step: `node cli.ts newspapper server`, the owner's.

## Outcome (2026-12-23)

Built in the commit that ends in `(brief 59)`.

- **The model first.** `Publishing.tla` has the removal as one step and the rule `ThePublishedSlidesExist`. Without the
  held render it breaks: a publish makes the last slide smaller, a render of the post ends, and the post is published with
  nothing on the disk (`Publishing.goes-in-use.cfg`). Taking the newest render with `optimized = 1` for the published one
  breaks it too (`Publishing.newest-smaller.cfg`), which is why the order looks at `published_at` first. The configs of
  today's code have three renders now, because with two the removal has too little to lose.
- **Which of two renders with the same text stays is not a rule.** Two publishes of one text can end in the other order
  than their renders. The next render then keeps the newer one and removes the one published last. Both were made smaller
  and have the same text.
- **The removal is synchronous**, so it is one step in the code as in the model, and nothing else runs meanwhile.
- **`zipRun` reads its files in one step**, so today no render can end in the middle of an export. The export holds its
  render all the same.
- **One case the task didn't name.** Two rows can name one folder: a name is used again when the highest folder of its
  date is gone. A folder that a row which stays names too is left alone, and so is the older row.
- **A path is taken only as a render writes it.** `output/x/../y` lies in the output folder and still stays.
- **Tried on a throwaway server** with invented posts: three renders left one folder and one row, and the ZIP had the
  newest slides. After a publish, an edit and two renders the published folder and the newest one were left; after
  Unpublish and a render, one. A publish that ran past the end of a render kept its twelve slides, and 2240 exports
  during a render were whole. A render whose browser was ended removed only its own folder.
- `core/src/render/index.ts` has one more line, the export of the new file, and `modules.md`, `architecture.md` and
  `status.md` a line each.
