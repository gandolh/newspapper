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
