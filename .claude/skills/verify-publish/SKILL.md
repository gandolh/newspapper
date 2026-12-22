---
name: verify-publish
description: Model-checks saving, rendering and publishing a post, so that no text is lost and the published slides show the text the post has. Use before and after a change to the editor's save queue, the render route, publishPost, or the posts and renders tables, and when check-models.mjs says verify-publish failed.
---

# Verify saving, rendering and publishing

Two small TLA+ models of the code, checked by TLC in every order the steps can happen, and a replay of each broken path
on the real code.

| Model | Rule | The harm when it breaks |
|---|---|---|
| `Publishing.tla` | `PublishedSlidesShowTheText`: the published slides show the text the post had when it was published | You post slides with an old text |
| `Publishing.tla` | `TheNewestRenderHasTheNewestText`: the newest render is the one of the newest text that was rendered | Publish and Export ZIP use an old render |
| `Publishing.tla` | `ASlideIsMadeSmallerOnce`: a slide is made smaller at most once | The slide gets softer each time |
| `Saving.tla` | `APostExistsOnce`: a post that was written once exists once | Two posts, and you write on in the wrong one |
| `Saving.tla` | `AFailedSaveIsSaid`: after a failed save the editor says so until the text is saved | You leave, and the text is gone |
| `Saving.tla` | `AFailedSaveIsTriedAgain`: a failed save is planned again with nobody typing | The text stays in one tab for hours |
| `Saving.tla` | `ALeftTextIsStored`: an editor that was left has its text stored, unless someone chose to leave without saving | The last words you typed are gone |

## What it found

The code of 2026-12-22 broke all seven. Each path was replayed on the real code and has a brief; a finding in the past
tense is fixed.

- **`PublishedSlidesShowTheText`.** Render, save an edit, publish: `publishPost` took the newest render whatever its
  text was, and the Posts page said nothing (`Publishing.old-text.cfg`). Fixed by
  [task 42](../../../corpus/briefs/done/42-publish-refuses-slides-with-an-older-text.md): a render remembers its text, and
  Publish looks twice. Comparing dates would have missed an edit saved while the render ran (`Publishing.by-date.cfg`),
  and looking only at the start one saved while the slides are made smaller (`Publishing.at-the-start.cfg`).
- **`AFailedSaveIsSaid`.** The session ended, and the next save's 401 opened the sign-in page in place of the editor,
  with the text gone (`Saving.leaves-the-editor.cfg`). Fixed by
  [task 43](../../../corpus/briefs/done/43-a-save-refused-by-a-closed-session-keeps-the-text.md): a save stays in the
  editor, and the bar says "Signed out, not saved" with a link to sign in in a new tab.
- **`APostExistsOnce`.** The first save was stored and its answer was lost, so the next save made a second post
  (`Saving.without-key.cfg`). Fixed by [task 44](../../../corpus/briefs/done/44-a-post-that-was-written-once-exists-once.md):
  the page names the post, and a repeat stores its text in the post that is there. A server that knew the repeat but
  didn't store its text would have made the editor say "Saved" for a text nobody has (`Saving.key-finds.cfg`).
- **`AFailedSaveIsTriedAgain`.** After a failed save nothing happened until the next edit (`Saving.no-retry.cfg`).
  Fixed by [task 45](../../../corpus/briefs/done/45-a-failed-save-is-tried-again.md): the queue tries again, after task 44,
  without which trying again by itself makes a second post with nobody typing (`Saving.retry-first.cfg`).
- **`ALeftTextIsStored`.** A link pressed within 900 ms of typing, or after a failed save, closed the editor and dropped
  the text (`Saving.leaves-unsaved.cfg`). Fixed by
  [task 38](../../../corpus/briefs/done/38-leaving-the-editor-saves-what-you-typed.md): a link, Back and "Sign out" wait
  for the save, and a dialog asks when it fails or takes over five seconds. The rule joined the model with that fix.
- **`TheNewestRenderHasTheNewestText`.** A render that started before an edit ended after the next render, and its row
  got the higher id (`Publishing.by-end.cfg`). Fixed by
  [task 46](../../../corpus/briefs/done/46-renders-of-one-post-take-turns.md): the renders of one post take turns.
- **`ASlideIsMadeSmallerOnce`.** A second Publish started while the first was between two slides, or a publish stopped
  half-way and was done again (`Publishing.one-by-one.cfg`). Fixed by
  [task 47](../../../corpus/briefs/done/47-a-slide-is-made-smaller-once.md): every slide is encoded, then the flag is read
  again and they are all written. Letting one publish run at a time left the second path open
  (`Publishing.one-at-a-time.cfg`).

`Saving.fixed.cfg` and `Publishing.fixed.cfg` hold with all seven fixes. Each fix was also checked alone.

## Run it

```sh
node vendor/house-style/bin/check-models.mjs run verify-publish
npx vitest run replay
```

The first needs Java 11 or later and takes under a minute. The second runs `core/src/publish/publish.replay.test.ts`,
`api/src/features/renders/render.replay.test.ts` and `ui/src/components/editor/saveQueue.replay.test.ts`. In each, a
plain test does the steps and a second one names the rule. A new finding's rule starts as `it.fails`, which turns red
when the bug is gone.
Leaving the editor is replayed in `ui/src/components/editor/EditorIsland.leaving.test.tsx`.

## When you change the code

1. Change the model in the same way. The comment over each action names its function. One action is the code between
   two `await`s, one SQL transaction, or one request on its way.
2. Run both commands. Read a broken rule's path with `/statechart`, then find each of its steps in the code. If a step
   can't happen there, the model is wrong; if every step can, it is a bug, and a replay shows it.
3. `node vendor/house-style/bin/check-models.mjs sync verify-publish` records the files' contents, once every run gives
   its recorded result. Run it only after steps 1 and 2.

## When a finding is fixed

1. Remove `.fails` from its replay.
2. Set the fixed value in every `today` config of that model, because each of them describes the code as it is. In
   `model.json` the config of the fixed rule becomes `holds`.
3. Move "(the code today)" in the model's comment to the new value.
4. Keep one config with the old value that still breaks the rule: copy the `today` config first, under a name such as
   `Publishing.old-text.cfg`.
5. Move the finding's line above to the past tense, repoint its link to `done/`, and `sync`.

## What it covers, and what it doesn't

- `Saving`: a tab that writes a new post and a second one that opens it, three edits, two failed requests, a session
  that ends and starts again at any moment, and each tab hidden or left at any moment. Four edits and three failures were
  tried once, before leaving was in the model, and changed nothing.
- `Publishing`: one post with three texts, two renders, two publishes, two slides, a publish that stops at any slide.
  Four texts, three renders and three slides were tried once and changed nothing.
- **Two tabs on one post are in the model, and "the last save wins" is not a rule here.** An older tab can replace what
  a newer one saved, and neither says so.
- A request whose answer is lost has reached the server before the page hears of the failure, or never does. A request
  that arrives after the next one is left out.
- Left out: a tab that closes, where the browser asks and nothing waits for the save; deleting a post that is open or
  being published, Unpublish, a render that fails (it adds no row), Import .wzd, Export ZIP while a publish runs, and a
  process killed while the smaller slides are renamed into place or before the flag is set.
