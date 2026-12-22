# Task 47: A slide is made smaller once

**Depends on:** none.

**Builder:** Sonnet.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by task 37. Both paths were found by TLC in `verify-publish` and replayed on the real `publishPost`.

## Context

Publishing saves each slide again as a smaller JPEG, which costs a little sharpness, and is meant to happen once for a
render. It can happen twice to the same slide:

- **Publish is pressed again while the first one runs,** from a second tab, or because the first answer was lost. Both
  see `optimized` as 0, and the second one takes slides that the first has already written.
- **A publish stops in the middle,** because the process was killed or a file couldn't be written. The slides before
  that point are smaller and the flag isn't set, so the next Publish starts again from the first slide.

The harm is small: the slides get a bit softer, once for each time it happens.

## Decisions

All settled. None is open.

- **Encode them all, then write them all.** `optimizeOutputDir` keeps the smaller slides in memory. Then, with no
  `await` in between: look at `optimized` in the database again, write the files, set the flag.
- **Without the second look it still breaks.** A second publish that began before the first one wrote would write over
  it. TLC finds that path too.
- **Not one publish at a time.** That closes the first path and leaves the second (`Publishing.one-at-a-time.cfg`).
- **Each file is written next to the old one and renamed over it,** so a full disk can't leave half a slide.

## Files you OWN

- `core/src/publish/index.ts` and `optimize.ts`, and their tests
- `core/src/publish/publish.replay.test.ts`, `.claude/skills/verify-publish/`

## Files you must NOT touch

- `api/`, `ui/`

## What to do

1. Remove `.fails` from both "the first slide is made smaller once" and see them fail.
2. Build it.
3. Follow "When a finding is fixed" in the skill, with `Encoding = "all, then write"`.

## Acceptance

- Both replays pass without `.fails`.
- When the second slide can't be read, the first is unchanged.
- `node vendor/house-style/bin/check-models.mjs run` is clean, and `npm run check` exits 0.
- Deploy step, the owner's: `node cli.ts newspapper server`.
