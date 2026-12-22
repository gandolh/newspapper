# Task 37: a checked model of saving, rendering and publishing a post, and charts of the main flows

**Depends on:** my-personal-skills task 79 (house-style 1.11.0 and plugin 0.98.0).

**Builder:** Opus: it reads code where the order of steps matters, writes a model of it and judges what a broken rule
costs.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by my-personal-skills after reading this repo's code (its wiki page `state-machines-2026-12-22.md`).
Nothing was run here.

## Context

A post is written in the editor, which saves by itself. Rendering takes seconds and makes the slides. Publishing takes
the newest render, makes its files smaller and marks the post as published; the person then exports the slides and
posts them by hand. Each of the three can be under way when the next one starts.

The tests run this code in one order. A model runs it in every order: `create-formal-verification-skill` describes the
steps in TLA+, a small language for this, and its checker, TLC, tries each order and prints the shortest path that
breaks a rule. `statechart` draws a user flow as a checked Mermaid chart. Both come with the personal-skills plugin.
The rules for using them are one page, the house-style skill's `references/state-machines.md`. Read it first.

## Decisions

All settled. None is open.

- **The verify skills become part of the repo.** `.gitignore` leaves out `.claude/skills/`, and git never looks inside <!-- lint-ok -->
  a folder it leaves out. So the line becomes `.claude/skills/*`, with `!.claude/skills/verify-*/` under it. <!-- lint-ok -->
  `.claude/skills` also leaves `ABANDONED_ROOTS` in `corpus/lint.sh`, as `docs/` did when it came back. <!-- lint-ok -->
- **One skill per subsystem:** `verify-publish`, in `.claude/skills/`. <!-- lint-ok -->
- **"Suspected" means read, not run.** It is a bug once TLC finds the path and a test replays it on the real code. One
  that doesn't happen is written down too, with the reason.
- **A rule that holds is a result.** The model stays, with a second config that breaks the rule, so that a later
  change to the code is checked against it.
- **No product code changes.** Each bug gets its own brief with the path, the harm and a fix the model has already
  passed. Its replay is a test that is expected to fail, so `npm run check` stays green until the fix is in.
- **TLC stays out of `npm run check`,** because it needs Java. `check-models.mjs` goes in: it fails when code changes
  under a model.

## `verify-publish`: save, render, publish

**What can happen at the same time.** A save while a render runs. An edit between the render and the publish. Two
clicks on Publish. The editor in two tabs. A save whose answer is lost.

**The rules it must keep**

1. The published slides show the text the post had when it was published, or the page said that they don't.
2. The newest render is the render of the newest text that was rendered.
3. A slide is made smaller at most once.
4. A post that was written once exists once.
5. After a failed save the editor says so until the text is saved.

**Read first**

- `ui/src/components/editor/saveQueue.ts`: `createSaveQueue`; `EditorIsland.tsx`: when it saves and renders
- `api/src/features/renders/render.ts` and `core/src/storage/renders.ts`: `latestRender`, when the row is written
- `core/src/publish/index.ts`: `publishPost`; `optimize.ts`: `optimizeOutputDir`; `api/src/features/posts/publish.ts`
- `ui/src/components/posts/PostsIsland.tsx`: what the list says before Publish

**Suspected**

1. `publishPost` takes the newest render whatever the text is now. An edit after the render is not in the published
   slides, and nothing in the list says so.
2. A render that started with the old text and ends after a later one is the newest by id.
3. Two publishes at once both see `optimized` as false, so the slides are encoded twice.
4. When the answer to the first save is lost, the next save creates a second post.
5. After a failed save nothing tries again until the next edit. The page does say that it failed.

**Where a replay gets in.** `ui/src/components/editor/saveQueue.test.ts` holds and fails saves already.
`core/src/publish/publish.test.ts` publishes without a browser.

## The user flows

`docs/user-flows.md`, one chart for each, 20 arrows or fewer, in the words on the screen. Under each chart: what it
leaves out, and the commit it was read from.

| Flow | Chart these too |
|---|---|
| Write a post, render it, publish it, export the slides | An edit after the render, a render that fails |
| From an article in the Reader to a post | An article that was already used |
| Bring in a .wzd file | A file with a mistake in it |

## Files you OWN

- `.claude/skills/verify-publish/` <!-- lint-ok -->
- The replay: `core/src/publish/publish.replay.test.ts` and `ui/src/components/editor/saveQueue.replay.test.ts`
- `docs/user-flows.md`, and its row in `docs/README.md`
- `vendor/house-style/` (the sync writes it) and `check:conventions` in `package.json`
- `corpus/`
- `.gitignore`, and `ABANDONED_ROOTS` in `corpus/lint.sh`

## Files you must NOT touch

- Product code, and the tests that are there already
- The .wzd format and the drawings of the slides
- `docs/docs/`: the site's own pages. `docs/user-flows.md` stays beside `docs/making-a-post.md`

## What to do

1. `npm run house-style:sync -- house-style-v1.11.0`, then `npm run check:conventions`. A new finding sits on a line
   with an apostrophe in its text and was always there: fix it in a commit of its own, the one change to product code
   this brief allows. If the tag doesn't exist, stop and tell the owner.
2. Read the files above, then write the skill by `create-formal-verification-skill`. Each step of the model has the
   name of its function. `<Model>.today.cfg` is the code as it is.
3. Write `model.json`: the files the model covers, and for each config `holds` or the rule it breaks. For a rule that
   holds today, add a config that breaks it. `node vendor/house-style/bin/check-models.mjs run` tells whether TLC
   agrees.
4. Replay each path on the real code, in the file named above.
5. For each bug: put the fix in the model, run it again, and file a brief in `corpus/briefs/todo/`.
6. `node vendor/house-style/bin/check-models.mjs sync <skill>`, then add
   `&& node vendor/house-style/bin/check-models.mjs` to the end of `check:conventions`.
7. Draw the flows by the `statechart` skill's `SKILL.md`.
8. In the wiki: a line in `status.md`, and in the page that describes this code what the model says about it.

## Acceptance

- `npm run check` passes.
- `node vendor/house-style/bin/check-models.mjs run` gives the recorded result for every config, and at least one
  config breaks a rule.
- Every suspicion above has an answer: a replay and a brief, or the reason it can't happen.
- With one line changed in a covered file, `check-models.mjs` fails. Undo the line.
- `git diff` shows no change to product code outside step 1.
- Every chart in `docs/user-flows.md` shows on GitHub.

## Owner steps

- Before: merge my-personal-skills' branch, push the tag `house-style-v1.11.0`, update the plugin to 0.98.0.
- Before: Java 11 or later on the machine that builds this (`java -version`). TLC downloads itself.
- After: read what broke, if anything did, and say which fix goes first.

## Outcome

Built 2026-12-22, in the commit whose subject ends in "(brief 37)". The house-style 1.11.0 sync is a commit of its own;
it found nothing new, so no product code changed.

**All five suspicions are real,** and TLC found a sixth break nobody had suspected. Each path was replayed on the real
code and has a brief with a fix the model has passed.

| Suspicion | Answer | Brief |
|---|---|---|
| 1. Publish takes the newest render whatever the text is | Yes: render, edit, publish | 42 |
| 2. An older render that ends last is the newest | Yes | 46 |
| 3. Two publishes encode the slides twice | Yes, for the slides the first one has already written. A publish that stops half-way and is done again does it too, with one click at a time | 47 |
| 4. A lost answer to the first save makes a second post | Yes | 44 |
| 5. After a failed save nothing tries again | Yes. The bar does say "Save failed", so rule 5 holds on this path | 45 |
| New: a save refused with a 401 | The sign-in page replaces the editor, and the text typed since the last good save is gone. This is what breaks rule 5 | 43 |

- **Four half fixes failed in the model** and stay as configs: comparing dates, looking at the text only at the start,
  one publish at a time, and a server that knows a repeated first save but doesn't store its text. Trying again by
  itself (45) makes a second post while 44 isn't in, so 44 comes first.
- **Task 38 asked whether the browser's storage should keep a copy.** No: task 45 has the reason.
- **A third replay file,** `api/src/features/renders/render.replay.test.ts`, is not in "Files you OWN". The order that
  breaks rule 2 is the render route's, which core can't replay. Only `renderSlides` is faked there. The editor's replay
  mounts the real editor over a fake server, so it covers `EditorIsland.tsx` and `api.ts` too.
- **Rule 5 is read as** "the text is still in the editor, and the bar never says Saved": after an edit the bar goes from
  "Save failed" to "Unsaved", then "Saving…".
- **Two tabs on one post:** the last save wins, and an older tab can replace newer text. No rule here forbids it, so
  the model has the two tabs and no finding.
- Each replay was also run against throwaway fixes in a scratch copy: all seven expected failures turned red, as they
  should on the day a fix lands.

Checks: `npm run check` exits 0 with 1168 tests passed and 7 expected to fail (1161 before). Two earlier runs failed only
on 5-second timeouts in `base-urls.test.ts` and `uploads-route.test.ts` while the machine was busy; the run that passed
had six test workers. `check-models.mjs run` gives the recorded result for all 13 configs in 39 seconds, one changed line
in `optimize.ts` made `check-models.mjs` fail, and the three charts were drawn with Mermaid 11.17.2 in Chromium. How they
look on GitHub shows after the push.
