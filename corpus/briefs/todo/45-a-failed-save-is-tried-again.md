# Task 45: A failed save is tried again

**Depends on:** [task 44](../done/44-a-post-that-was-written-once-exists-once.md). Without it, trying again by itself makes a
second post with nobody typing (`Saving.retry-first.cfg`).

**Builder:** Sonnet.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by task 37. The path was found by TLC in `verify-publish` and replayed on the real editor.

## Context

You type the last sentence, the save fails because the connection dropped for a moment, and you stop typing. The bar
says "Save failed" and stays that way for hours, with the server long back. Only another edit or the Save button saves
the text. Until then it is in that one tab, and a closed laptop or a phone that drops the tab loses it.

The autosave effect in `EditorIsland.tsx` starts its timer when the text or the theme changes, and the queue in
`saveQueue.ts` stops at the first error.

The path: type, the save fails, wait.

## Decisions

All settled. None is open.

- **The queue tries again,** 5 seconds after a failure, then after twice as long each time, up to a minute. It tries at
  once when the browser says it is online again and when the page is looked at again.
- **A good save, a new edit or leaving the editor ends the plan.** An edit has its own timer.
- **A text the server refuses (400, 404) is not tried again:** the answer would be the same.
- **The bar keeps saying "Save failed"** until the next try starts. The message shows once, not at each try.
- **No copy in the browser's storage.** Task 38 left that question to task 37. With this task and 43 the text stays on
  the screen and is sent as soon as the server answers, so a copy would only help when the page dies while the server
  can't be reached. That doesn't justify a second place where a post can be, and be older.

## Files you OWN

- `ui/src/components/editor/saveQueue.ts` and `EditorIsland.tsx`, and their tests
- `ui/src/components/editor/saveQueue.replay.test.ts`, `.claude/skills/verify-publish/`

## Files you must NOT touch

- `api/`, `core/`

## What to do

1. Remove `.fails` from "the text is saved once the server is back, with no other edit" and see it fail.
2. Build it in the queue. Test the waits with fake timers, and that a refused text is sent once.
3. Follow "When a finding is fixed" in the skill, with `Retries = TRUE`.

## Acceptance

- The replay passes without `.fails`.
- With the server down for a minute, the text is stored within a minute of its return and nobody touched the page.
- `node vendor/house-style/bin/check-models.mjs run` is clean, and `npm run check` exits 0.
- Deploy step, the owner's: `node cli.ts newspapper all`.
