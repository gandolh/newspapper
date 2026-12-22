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

## Decisions

All settled. None is open.

- **Leaving the page inside the app saves first,** through the same queue, and goes on when the save has succeeded.
- **If that save fails, a dialog asks:** "Stay" or "Leave without saving".
- **Closing the tab** uses the browser's own question, only while something is unsaved. When the page is hidden, a
  save starts as well, because a phone may never come back to it.
- **The queue stays the only way to save**, one at a time.
- **No copy in the browser's storage here.** Task 37 decides whether one is needed.

## Files you OWN

- `ui/src/components/editor/EditorIsland.tsx`, the router's guard, a dialog, and their tests

## Files you must NOT touch

- `api/`, `core/`

## What to do

1. Test four ways out: a link at once after typing, a link after a failed save, a closed tab, a hidden page.
2. Add the guard.

## Acceptance

- In the first and last case the server has the text. In the second the dialog asks, and "Stay" keeps the text.
- With nothing unsaved no question ever shows.
- `npm run check` exits 0. Deploy step: the UI, the owner's.
