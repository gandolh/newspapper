# Task 58: Deleting in the editor offers Undo

**Depends on:** none. Task 60 comes after this one and uses the same toast.

**Builder:** Sonnet: one toast with a button, and one function for three deletes.

**Before you start:** run `brief-board guide`.

Filed 2026-12-23 from the owner's answer of that day: yes, an "Undo" after a slide or a block is deleted. Line numbers
are from that day.

## Context

A slide or a block goes with one press, and the text is saved a moment later. Only the source pane's own undo brings it
back, and not everybody knows that. Three places delete:

- "Delete slide" in the slide's menu (`ui/src/components/editor/EditorIsland.tsx:476`)
- "Delete" in the inspector (line 489)
- "Delete" and the Delete key in the layout view (`ui/src/components/layout-editor/LayoutEditor.tsx:249-253`, 274-279)

`corpus/wiki/decisions-ui.md:84` says "no undo" and leaves the last word to the owner. This is that word.

## Decisions

All settled. None is open.

- **The toast that exists gets a button.** `addToast` (`ui/src/components/ui/Toast.tsx:14-16`) takes an optional action,
  drawn with Base UI's `Toast.Action` and underlined as "Sign in" is in the save status (`EditorIsland.tsx:526-533`).
- **The words are "Slide deleted" or "Block deleted", and "Undo".** Anything that isn't a slide is a block.
- **It stays for 8 seconds,** twice as long as other toasts, because you have to read it and reach it. Base UI stops the
  clock while the pointer or the focus is on it.
- **Undo puts back the text from right before the delete and selects what came back.** For the save it is an edit like
  any other.
- **The offer ends with the next change of the text.** The whole old text would take that change away, and one slide put
  back into a changed text can land in the wrong place. A second delete has an offer of its own and ends the first.
  Opening another post ends it.
- **The three places go through one function.** The layout view gets a prop for it, because today its deletes and its
  other changes arrive the same way (`onChange`, `EditorIsland.tsx:683`).
- **Ctrl+Z stays with the source pane.** That wasn't asked for.

## Files you OWN

- `ui/src/components/ui/Toast.tsx`, `ToastAndTabs.chromium.test.ts`
- `ui/src/components/editor/EditorIsland.tsx`, and a new test beside it
- `ui/src/components/layout-editor/LayoutEditor.tsx`: the new prop, and its test
- `corpus/wiki/decisions-ui.md` (line 84), `design-components.md`
- `.claude/skills/verify-publish`: the recorded contents

## Files you must NOT touch

- `PreviewPane.tsx` and `preview/`: task 51 has them
- `saveQueue.ts`, `leaving.ts`

## What to do

1. The toast's action, with a test in Chromium: the button is reached with F6 and Tab, and pressed with Enter.
2. The same while the layout view is open. That is a modal dialog over the page. Base UI leaves its toasts out of what a
   dialog blocks, so this should work, and the test has to show it.
3. The function and the three places.
4. `EditorIsland.tsx` is one of the files `verify-publish` describes. Follow "When you change the code" in
   `.claude/skills/verify-publish/SKILL.md`: run `node vendor/house-style/bin/check-models.mjs run verify-publish`, then
   `sync verify-publish`.

## Acceptance

- In a browser: delete the second slide of three and press "Undo". The source is the same as before, letter for letter,
  and the slide is selected. After a reload it is still there.
- The same for a block in the inspector, and for one in the layout view with the Delete key.
- Delete, type a letter: the offer is gone.
- A picture of the toast at 390 px and at 1280 px, and in the layout view.
- The tests that are in `ToastAndTabs.chromium.test.ts` and `EditorIsland.leaving.test.tsx` today pass unchanged.
- `npm run check` exits 0. Deploy step: `node cli.ts newspapper all`, the owner's.

## Outcome (2026-12-23)

Built in the commit ending (brief 58).

- Walked in Chromium on a throwaway server with invented posts: delete and Undo from the slide menu (after a reload the
  slide is still there), the inspector and the layout view's Delete key; the button is two Tabs after F6, and focus on
  it holds the toast past 8 seconds. Pictures at 390 and 1280 px and in the layout view.
- A screen reader was not run. The accessibility tree has a polite region "Notifications" holding a dialog
  "Slide deleted" with a button "Undo".
