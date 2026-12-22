# Task 42: Publish refuses slides with an older text

**Depends on:** none. The first to build of the six that task 37 filed (42 to 47).

**Builder:** Opus: a schema step and a check that has to sit in the right place.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by task 37. The path was found by TLC in `verify-publish` and replayed on the real `publishPost`.

## Context

You fix a mistake in a post after rendering it, press Publish, then Export ZIP. The slides in the ZIP still have the
mistake, and nothing said so: the card shows "3 slides" and a date. If you don't open the pictures before you post
them, the old text goes public.

`core/src/publish/index.ts`, `publishPost`, takes the newest render and never asks which text it was made from. No row
says it.

The path: render, save an edit, publish.

## Decisions

All settled. None is open.

- **A render remembers its text.** `renders` gets a `source_hash`: SHA-256 of the theme's name, a new line and the
  markup, as the render route read them. It is a new schema step.
- **`publishPost` refuses a render whose hash isn't the post's.** It looks twice: at the start, so that nothing is
  encoded for nothing, and again in the step that sets the status, with no `await` between the look and the write. The
  route answers 409: "The text changed after the last render. Render it again, then publish."
- **Not by date.** `updated_at` later than the render's `created_at` misses an edit saved while the render ran
  (`Publishing.by-date.cfg`). It also moves when a post is unpublished.
- **Not only at the start.** An edit saved while the slides are made smaller would get through
  (`Publishing.at-the-start.cfg`).
- **The card says it first.** `GET /api/renders` adds `current` to each render. When it is false the card says "Edited
  since the render" next to the number of slides, and Publish is off. Export ZIP stays on.
- **A render from before this step has no hash** and counts as older: one more render before that post is published.
  Posts already published stay published.

## Files you OWN

- `core/src/publish/index.ts`, `core/src/storage/db.ts` and `renders.ts`, `api/src/features/renders/`,
  `api/src/features/posts/publish.ts`, `ui/src/components/posts/PostsIsland.tsx`, and their tests
- `core/src/publish/publish.replay.test.ts`, `.claude/skills/verify-publish/`

## Files you must NOT touch

- `core/src/publish/optimize.ts` (task 47), the editor

## What to do

1. Remove `.fails` from "slides with an older text are not published" in the replay and see it fail. Its `render()`
   helper needs to hand the hash to `recordRender`.
2. Build it. Test a save during the render, and a save while `publishPost` encodes.
3. Follow "When a finding is fixed" in the skill, with `Stale = "at the end"`.
4. Update the wiki's `api.md`, `data.md` and `migrations.md`.

## Acceptance

- The replay passes without `.fails`.
- A card whose post was edited after its render says so, and Publish is off until the next render.
- `node vendor/house-style/bin/check-models.mjs run` is clean, and `npm run check` exits 0.
- Deploy step, the owner's: `node cli.ts newspapper all`.

## Outcome, 2026-12-22

Built in the commit ending in "(brief 42)". `renders` has a `source_hash` (schema 7) and `sourceHash()` in
`core/src/storage/renders.ts` makes it. `publishPost` throws `StaleRenderError` when the hash isn't the post's, at the
start and again right before the status is set, and the route answers 409 with its sentence. `latestRender` and
`latestRenders` return `current`, which `GET /api/renders` passes on to the card.

- A render that is refused at the second look keeps its smaller slides and its `optimized` flag, so rendering the old
  text again isn't needed when the edit is undone: the hash matches again and Publish goes through.
- A post that is deleted while its slides are made smaller now answers 404. It answered 200 with the deleted post before.
- Every render from before this step counts as older, so a published post's card also says "Edited since the render" until
  its next render.

The replay failed without the fix and passes with it. In `verify-publish`, `Stale` is "at the end" in the three `today`
configs, and `Publishing.old-text.cfg` keeps the broken path. The flows in `docs/user-flows.md` lost their two red states.
A database written by the version 6 code, with 25 posts and 13 renders, opened with every row as it was.
