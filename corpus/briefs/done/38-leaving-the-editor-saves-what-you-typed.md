# Task 38: Leaving the editor saves what you typed

**Depends on:** none. Task 37 models saving; build this one first.

**Builder:** Opus: it touches the save queue.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by an improvements sweep over the estate's repos. The code was read again before filing. Line numbers
are from that day.

## Context

The editor saves on its own shortly after you stop typing. When you leave before that, the text is saved too.

`ui/src/components/editor/EditorIsland.tsx:322-326` clears the timer when the page closes and saves nothing. Type,
press Posts within 900 ms, and the last words are gone. After "Save failed" the same click loses everything since the
last good save, with no question. A post that was never saved disappears whole. Nothing in `ui/src` listens for the
page closing. Gazette's editor has such a guard.

"Sign out" in the header is one more way out. It ends the session first, so a save after it is refused.

## Decisions

All settled. None is open.

- **Leaving the page inside the app saves first,** through the same queue, and goes on when the save has succeeded.
- **"Sign out" saves first too,** and ends the session only after that.
- **If that save fails, a dialog asks:** "Stay" or "Leave without saving".
- **Closing the tab** uses the browser's own question, only while something is unsaved. When the page is hidden, a
  save starts as well, because a phone may never come back to it.
- **The queue stays the only way to save**, one at a time.
- **No copy in the browser's storage here.** Task 37 decides whether one is needed.

## Files you OWN

- `ui/src/components/editor/EditorIsland.tsx`, the router's guard, the header's "Sign out", a dialog, and their tests

## Files you must NOT touch

- `api/`, `core/`

## What to do

1. Test five ways out: a link at once after typing, a link after a failed save, "Sign out", a closed tab, a hidden
   page.
2. Add the guard.

## Acceptance

- After a link, after "Sign out" and after a hidden page the server has the text. After a failed save the dialog asks,
  and "Stay" keeps the text.
- With nothing unsaved no question ever shows.
- `npm run check` exits 0. Deploy step: the UI, the owner's.

## Outcome (2026-12-22)

Built in the commit that ends in "(brief 38)". The router has one guard (`guardLeaving` and `leavePage` in
`ui/src/router.tsx`), the editor sets it, and `ui/src/components/editor/leaving.ts` holds the click that waits for the
save. "Sign out" goes through the same guard before it calls the vendored Ward hook. The dialog is `LeaveDialog.tsx`.

Two calls the brief left open:

- **A click while a retry waits saves at once,** then goes on or asks. The retry can be a minute away.
- **The dialog comes after five seconds without an answer,** and says that the changes have not gone through yet. If the
  save gets through while the dialog is open, also by a retry, the page goes on by itself.

Beyond the five ways out:

- **The browser's Back is a sixth,** and on an Android phone the usual one. The address goes straight back to the post
  and the page leaves once the text is stored. "Stay" leaves you on the post's own address.
- **Text in the title or an inspector field that isn't finished yet counts as unsaved** for Back and a closing tab.
- **After "Leave without saving" on Sign out** the browser doesn't ask a second time. If the sign-out itself then fails,
  the text is guarded again.
- **A new post stored after you left without saving** no longer writes its `?post=` into the next page's address.

Every save up to 64 KB is sent with `keepalive`, so one that is on its way outlives the page. A longer one goes the
normal way: a page that is only hidden still stores it, a tab that closes may not.

`saveQueue.ts` changed in one line: a second `save()` while the same text is on its way no longer sends it twice.
Without it, "Sign out" could be followed by a save of the ended session. In `verify-publish`, `Saving.tla` got leaving,
staying and hiding the page, the rule `ALeftTextIsStored`, and `Saving.leaves-unsaved.cfg` for the old behaviour.
`leaving.ts` and `router.tsx` joined the files it covers. All 19 runs give their recorded result.

Of the first 23 tests, 21 failed before the change; the two others check that nothing is asked or sent with nothing
unsaved. All 25 pass now. Each way out was walked in Chromium against a real server with made-up posts, at 390x844 and
1280x800 in light and dark. "Hidden" was a faked `visibilityState` there, and a closed tab was a real one.
`npm run check` exits 0 (1242 tests). The image was not built.
