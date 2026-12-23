# Task 60: An old tab doesn't replace a newer text

**Drawing:** design/60-an-old-tab-does-not-replace-a-newer-text/, approved 2026-12-23. Where a number here and the
drawing differ, the drawing wins.

**Depends on:** 58, which changes `EditorIsland.tsx` and makes the toast with "Undo".

**Builder:** Opus: a race between two tabs, a lost answer, and the checked model.

**Before you start:** run `brief-board guide`.

Filed 2026-12-23 from the owner's answer of that day: the editor says that the post was changed somewhere else, and asks.
Line numbers are from that day.

## Context

Leave a post open on the laptop, change it on the phone, then type a letter on the laptop. The laptop's text is saved
over the phone's, and neither says so. `PUT /api/posts/:id` takes whatever comes
(`api/src/features/posts/routes.ts:93-115`), and the skill `verify-publish` names this as left out: "Two tabs on one post
are in the model, and 'the last save wins' is not a rule here."

## The drawing

Drawn and approved on 2026-12-23: the editor at 390 px and at 1280 px with the line that asks, over the text and under
the bar, and the screen as it was beside it. The line:

> This post was changed somewhere else. **Load the newer text** · **Keep mine**

What the owner approved with it:

- "Load the newer text" is the filled button, because it can be undone. "Keep mine" is the outlined one.
- The line has the outline and the warning sign the app uses for a problem, and it is an `alert`.
- While it asks, the save status says "Not saved, waiting for you", in the colour of "Save failed".
- On a phone the sentence stands on one row and the two buttons side by side under it.

## Decisions

Settled, whatever the drawing says.

- **A post's version is the hash of its theme and its text** (`sourceHash`, `core/src/storage/renders.ts:24-26`). The API
  sends it as `version` with every full post, and nothing is added to the database. `updatedAt` would ask for nothing:
  publishing changes it and not the text (`core/src/storage/posts.ts:190-203`).
- **A save says which version it began from (`basedOn`).** It is compared inside the update's transaction. On another
  version the answer is 409 with the post as it is, and nothing is stored. A save without `basedOn` works as today.
- **An answer that got lost isn't somebody else.** On a 409 the page first compares the server's text with every text it
  sent without hearing back. If it is one of those, the page takes the version and saves again, and nobody is asked.
- **Otherwise saving stops until you choose.** No try is planned, and typing goes on.
- **"Load the newer text" shows the other text,** and a toast says "The newer text is here" with "Undo", which brings
  yours back.
- **"Keep mine" saves your text over that version.** If it changed again meanwhile, the line comes back.
- **Leaving while it asks shows the dialog that a failed save shows.** A tab that is closed can't ask, and the browser's
  own question stays.

## Files you OWN

- `ui/src/components/editor/saveQueue.ts`, `EditorIsland.tsx`, a new component for the line, their tests and replays
- `api/src/features/posts/routes.ts`, `schemas.ts`, `core/src/storage/posts.ts`, their tests
- `ui/src/lib/types.ts`, `.claude/skills/verify-publish/`
- `corpus/wiki/api.md`, `decisions-ui.md`

## Files you must NOT touch

- `core/src/publish/`, `api/src/features/renders/`, the database's steps

## What to do

1. The model first: `Saving.tla` gets the version, the refusal and the two answers, and the rule "a newer text isn't
   replaced unasked". It has to break on the code as it is.
2. The API, then the queue, then the line.
3. A replay with two editors on one server. `run` and `sync verify-publish` as the skill says.

## Acceptance

- Two real browser windows on one post: change it in the first, type in the second. The second shows the line, and the
  first one's text is on the server.
- "Load the newer text" and then "Undo" gives the second one's text back. "Keep mine" stores it.
- With the answer of a save lost and the next save sent, nobody is asked.
- Publishing or unpublishing in the first window makes the second one ask nothing.
- One window alone never shows the line, in the whole existing test suite.
- `npm run check` exits 0. Deploy step: `node cli.ts newspapper all`, the owner's.

## Outcome (2026-12-24)

Built in the commit that ends in `(brief 60)`.

- **The model first.** `Saving.tla` has the version, the refusal, the two answers and Undo. The rule
  `ANewerTextIsReplacedOnlyWhenAsked` breaks on the code of before (`Saving.last-save-wins.cfg`), and
  `NobodyIsAskedAboutTheirOwnText` breaks when a refused page asks at once (`Saving.asks-about-its-own.cfg`).
- **The model found a case the task didn't name.** A new post is stored, its answer is lost, another window opens the post
  and writes in it, and the first window's repeat replaces that (`Saving.first-save-twice.cfg`). So the editor's first save
  says `basedOn: null`, and its repeat gets the 409 with the post.
- **A lost answer costs one request more:** the repeat is refused, the page finds its own text and saves again. The replay
  of a first save whose answer is lost counts three saves now, where it counted two.
- **"Undo" brings back the text and the question.** The task said "brings yours back". Putting only the text back would
  save it over the newer one a second later, unasked.
- **What "Load the newer text" shows is the post as the refusal had it.** If it changed again since, the next save is
  refused and the line asks again.
- **One order of steps is left as it is.** A's "Keep mine" puts back the text that B had begun from, while B still tries
  to send a save whose answer was lost: B's try is stored, and A is asked at its next save. The version is the text, not
  the moment, and no text is replaced that the window hadn't shown.
- **Behind the full-screen layout editor the line can't be seen.** Nothing is sent meanwhile, and the line is there when
  that view closes.
- **Tried in two real windows** on a throwaway server with invented posts, 27 checks: the line and the stored text, both
  answers, Undo, a third change, a refusal in the middle of typing, a lost answer, Publish and Unpublish, a reload, and
  leaving. The line has the drawing's sizes, 58 px at 1280 and 106 px at 390, also in dark.
- `core/src/types.ts`, `core/src/storage/index.ts` and `ui/src/lib/api.ts` changed too: the post's `version`, the export
  of the refusal, and the body of an answer that failed. `docs/user-flows.md` has the question in two lines.
