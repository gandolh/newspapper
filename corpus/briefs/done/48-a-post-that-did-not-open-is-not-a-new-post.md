# Task 48: A post that didn't open is not a new post

**Depends on:** none. Tasks 38, 43, 44 and 45 change the same file, so build them one at a time.

**Builder:** Sonnet: one state in the editor and its tests.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by the second, deeper improvements sweep over the estate's repos. The code was read again before
filing. Line numbers are from that day.

## Context

When the editor can't load the post you opened, it says so and offers "Try again". It doesn't start a new post.

Today it shows a short message in the corner and the starter text "Hello, Wizard", with your post's number still in
the address. The first letter you type is saved as a new post, and the address changes to that one. The post you
wanted is safe on the server, but it looks as if its text was replaced, and Posts now holds a "Hello, Wizard" nobody
asked for. One failed answer is enough, such as a restart during a deploy.

The effect in `ui/src/components/editor/EditorIsland.tsx:290-321` catches the failure, shows the message and leaves
the starter document with no post id, so the save queue makes a post. Seen in a browser on 2026-12-22: `GET
/api/posts/1` answered 500, one space was typed, `POST /api/posts` went out and the address became `?post=7`.

## Decisions

All settled. None is open.

- **A failed load shows an error in place of the editor,** with the reason and "Try again". The title, the panes, Save
  and Render don't show until the post is there.
- **A post that is gone (404) keeps its sentence** "That post no longer exists.", with the buttons "New post" and
  "Back to your posts" in place of "Try again".
- **Nothing is saved while the error shows.** The save queue gets no document.
- **The address stays as it was,** so a reload is a second try.
- **If task 40 is built first, its component is used.** If not, this task makes it and task 40 uses it.
- **An address with no post number still opens a new post,** as today.

## Files you OWN

- `ui/src/components/editor/EditorIsland.tsx`, `ui/src/components/editor/EditorIsland.missing-post.test.tsx`, the
  error component

## Files you must NOT touch

- `ui/src/components/editor/saveQueue.ts`, `api/`, `core/`

## What to do

1. Write the tests: a 500, a lost connection and a 404. Each waits longer than the autosave does and expects no POST.
2. Add the state.

## Acceptance

- After a 500 the page shows the reason and "Try again", which opens the post once the server answers.
- After a 404 the page says that the post no longer exists. "New post" opens the starter text with no number in the
  address.
- No request writes anything until a post is open.
- `npm run check` exits 0. Deploy step: the UI, the owner's.

## Outcome (2026-12-22)

Built. A post that fails to load shows "That post didn't open", the reason and "Try again"; a 404 shows "That post no
longer exists." with "New post" and "Back to your posts". The title, Save, Render and the panes don't show while the
post is loading or after it failed, so the save queue has nothing to write. The error component is
`ui/src/components/ui/LoadError.tsx` (`title`, `reason`, `onRetry`), for task 40 to use.

- The reason is what the server answered ("Internal Server Error" for a plain 500), or "The server did not answer." when
  no answer came.
- A session that ended (401) goes to the sign-in page as before, with the post's address as `next`; the error is behind
  it.
- "Try again" pressed twice asks once: the first press replaces the error with the loading placeholder.
- "New post" replaces the dead address with `/`, so Back doesn't return to it.

The missing-post test file has the six cases; all failed against the old editor. The error was looked at in Chromium on
a stubbed API at 390x844 and 1280x800, light and dark. `check-models.mjs sync verify-publish` ran clean: the model has
no step for a failed load, which opens no editor. Awaits `node cli.ts newspapper deploy`.
