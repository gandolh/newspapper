# Brief 26: The rest of the UI loses its AI tells in words and look

**Depends on:** [brief 18](./18-the-editor-says-less.md) (the editor's rows already left the todo).

**Builder:** Sonnet. Strings, a few class names, two shared components, and the tests that match them.

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

Filed 2026-12-11 from [the unslop todo](../../todos/unslop-the-ui.md); findings and reasons in
[ai-tells.md](../../wiki/ai-tells.md).

## Context

The todo's 17 word rows and 6 look rows are all that is left after brief 18. Every string was re-checked against
today's source on 2026-12-11; line numbers in the todo had drifted by a few lines (`PostsIsland.tsx` 426 is now 473,
`LibraryPanel.tsx` 209 and `SourcesPanel.tsx` 486 are unchanged) and no row had been changed already.

## Decisions

All settled, none open.

- **Owner, 2026-12-09:** "Go with recommended for all of them." So every row takes the todo's proposal, and the five
  open calls on the page take its recommendation:
  1. Quotes and apostrophes go straight in the nine named lines: `messages.ts:41`, `PostsIsland.tsx` (six lines),
     `ReaderIsland.tsx` (two lines). The clipboard line stays.
  2. Source or feed: keep both words where they are.
  3. The two failure phrasings stay as they are.
  4. The toast follows the board: graphite fill, no stripe, the word mark and the message in the board's ink.
  5. The empty state follows the board: left-aligned, no icon, no dashed box. The `icon` prop leaves `EmptyState`
     and its callers.
- **The look rows** take the todo's fix: no stripe and no left padding on the Login messages, the image picker's
  upload error and the Settings `problem` and `note` classes; errors lead with `Icon name="alert"`, notes stay plain.
  `Icon name="info"` replaces the typed circled i, `Icon name="plus"` the typed plus, and `font-galley`,
  `text-label`, `text-body` replace the off-token monospace and pixel sizes in `SourcesPanel.tsx`.
- **Words:** a dash that joined clauses becomes a middle dot in page titles and a full stop elsewhere; blank cells
  read `none`, `not fetched yet` and `Uncategorized`.
- The Library's quoted-note stripe (`LibraryPanel.tsx:180`) is a quotation, not a message; it stays.

## Files you OWN

`ui/src` (the files the todo names, plus `Toast.tsx`, `EmptyState.tsx` and the call sites that pass `icon`),
`core/src/storage/sources.ts`, `core/src/uploads/index.ts`, `api/src/features/uploads/routes.ts`, the two tests the
todo names (`routes.test.tsx`, `messages.test.ts`), and the closeout files.

## What to do

1. Word rows, then tests that match them.
2. Look rows, the toast and the empty state.
3. Before and after shots: Login with an error, Settings with a problem, Sources with a failed feed (pinged), at
   1280×800 light and 390×844 dark. The image picker's upload error is not reached (an upload refusal needs a file
   over 10 MB through the editor).

## Acceptance

- [ ] No `border-l-2` left in `LoginIsland.tsx`, `ImagePicker.tsx`, `settingsLooks.ts`; no `ⓘ`, `+ Add source`,
  `[font-family:monospace]` or `text-[12px]`/`text-[14px]` in `SourcesPanel.tsx`; `Toast.tsx` has no `border-l`.
- [ ] `grep -rn "Unknown error\|API offline\|byte (10" ui core api` finds nothing.
- [ ] The tests for the changed files pass; `npm run check` exits 0 once at the end.
- [ ] Shots taken and looked at; the outcome note says what they show.
- [ ] End move `ready_for_deploy`.

## Owner steps

- `node cli.ts newspapper server` from vps-deploy (the stack has no `deploy` phase; the image builds the web).

## Outcome (2026-12-11)

Built as specified, in commit 303e7f8: the 17 word rows, the 6 look rows, the nine straight quotes, a graphite toast
with no stripe and a left-aligned empty state with no icon (the `icon` prop is gone from `EmptyState` and its callers).
Tests that moved: `routes.test.tsx` (the tab title) and `messages.test.ts` (the fallback message); both failed on the old
strings once the expected text changed and pass now. `npm run check` exit 0 through heavy.sh, after installing the
Chromium build `playwright` 1.60 wants (`node node_modules/playwright/cli.js install chromium`; `npx playwright` picks
the 1.63 copy under `@playwright/test` and installs the wrong build).

Shots in `corpus/verify/26/` (`before-` and `after-`, Login with an error, Settings with a wrong-password problem,
Sources with one pinged failed feed, at 1280 light and 390 dark): the red stripes are gone, the alert icon leads the
messages (first try had it on its own line, so the message classes got `flex items-start gap-half`), the failed ping
shows `error` with the info icon, health cells read `not fetched yet` on one line, and the address column is the
galley face. Not shot: the image picker's upload error, the toast and the empty state on screen.
