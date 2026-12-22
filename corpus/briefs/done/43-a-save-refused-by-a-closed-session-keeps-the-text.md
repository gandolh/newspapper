# Task 43: A save refused by a closed session keeps the text

**Depends on:** none. Build it before or together with [task 38](../todo/38-leaving-the-editor-saves-what-you-typed.md), whose
"leave this page?" question would otherwise show on this path.

**Builder:** Sonnet.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by task 37. The path was found by TLC in `verify-publish` and replayed on the real editor.

## Context

You write while your session ends: it got too old, you signed out or changed the password elsewhere, or you came in
through Ward and Ward doesn't answer for a moment. The next autosave gets a 401, and `api()` in `ui/src/lib/api.ts`
opens the sign-in page in place of the editor. What you typed since the last good save is gone, and nothing says so.
A post that was never saved is gone whole.

The path: the session ends, type, wait for the autosave.

## Decisions

All settled. None is open.

- **A save never leaves the editor.** `create` and `update` in `EditorIsland.tsx` pass `skipAuthRedirect: true`, which
  `api()` already has.
- **The bar says "Signed out, not saved"** in the place of "Save failed", with a link "Sign in" that opens the sign-in
  page in a new tab. The session is a cookie, so signing in there is enough, and the next save goes through.
- **Every other request keeps the redirect.** Only a save has text to lose.

## Files you OWN

- `ui/src/components/editor/EditorIsland.tsx` and its tests
- `ui/src/components/editor/saveQueue.replay.test.ts`, `.claude/skills/verify-publish/`

## Files you must NOT touch

- `ui/src/lib/api.ts`, `api/`, `core/`

## What to do

1. Remove `.fails` from "the editor stays open with the text in it" and see it fail.
2. Build it. Test that a save after signing in again stores the text.
3. Follow "When a finding is fixed" in the skill, with `SignedOut = "stays"`.

## Acceptance

- The replay passes without `.fails`.
- With the session closed, the text stays on the screen and the bar says why it isn't saved.
- `node vendor/house-style/bin/check-models.mjs run` is clean, and `npm run check` exits 0.
- Deploy step, the owner's: `node cli.ts newspapper all`.

## Outcome (2026-12-22)

Built as decided. `create` and `update` in `EditorIsland.tsx` pass `skipAuthRedirect`, and a 401 puts "Signed out, not
saved" in the bar with a "Sign in" link that opens a new tab. No toast goes with it, since the server's word for it is
"unauthorized" and the bar already says why. Every other request still redirects.

The replay failed without the change and passes with it, and a test stores the text with the next Save after signing
in. In `verify-publish`, `SignedOut` is "stays" in the three `today` configs, and `Saving.leaves-the-editor.cfg` keeps
the broken path. The bar was not looked at on a phone.
