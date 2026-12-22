# Task 46: Renders of one post take turns

**Depends on:** none. After [task 42](../done/42-publish-refuses-slides-with-an-older-text.md) the harm is smaller.

**Builder:** Sonnet.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by task 37. The path was found by TLC in `verify-publish` and replayed on the real render route.

## Context

You press Render in the editor, notice a mistake, fix it, go to Posts and press Render there. The first render is still
running on the server. If it ends last, because it had more slides, its row gets the higher id. Then the card's picture,
Publish and Export ZIP all use the slides with the mistake, although the page said "Rendered" for the new text.

`latestRender` takes the highest id, and `api/src/features/renders/render.ts` adds the row when a render ends.

The path: render, save an edit, render again, the second ends, the first ends.

## Decisions

All settled. None is open.

- **One render of a post at a time.** A second one waits until the first has ended, well or not, and reads the text
  only then. Two different posts still render side by side.
- **In memory:** one chain of promises for each post in the route's module. The API is one process, and a restart ends
  every render anyway.
- **Not by start time.** Ordering rows by a clock would let an older render win after the clock is set back.

## Files you OWN

- `api/src/features/renders/render.ts` and its tests
- `api/src/features/renders/render.replay.test.ts`, `.claude/skills/verify-publish/`

## Files you must NOT touch

- `core/`, `ui/`

## What to do

1. Remove `.fails` from "the newest render has the newest text" and see it fail.
2. Build it. Test that a render that fails lets the next one start.
3. Follow "When a finding is fixed" in the skill, with `Order = "in turn"`.

## Acceptance

- The replay passes without `.fails`.
- `node vendor/house-style/bin/check-models.mjs run` is clean, and `npm run check` exits 0.
- Deploy step, the owner's: `node cli.ts newspapper server`.

## Outcome (2026-12-22)

Built. The render route runs through `inTurn` in `api/src/features/renders/render.ts`: one promise chain for each post
id, and the entry is dropped when its last render ends. The post is read inside the turn. A test each for a failed
render letting the next one start, and for two posts rendering side by side. The replay passes without `.fails`, which
failed first ("May" where "June" was expected). `Order = "in turn"` is in the three `today` configs, the old value is
kept in `Publishing.by-end.cfg`.

What ends a render that hangs: a slide's load (20 s), its fonts (10 s) and Playwright's default screenshot timeout
(30 s) each fail it, and the chain goes on. Nothing ends one where a connected browser stops answering `newContext`,
`newPage` or `close`, or where writing the files never returns. That is left as it is: before this task such a render
hung by itself, and now it also holds the next renders of the same post until a restart.

A waiting render sends no event until its turn. Awaits `node cli.ts newspapper server`.
