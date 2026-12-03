# Brief 24: A .wzd file is imported from the Posts page and opens in the editor

**Depends on:** nothing (it runs after 23 only to keep the order).

**Builder:** Sonnet. One button, one client-side import function and its tests; the API already takes the body.

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

Filed 2026-12-02 from the owner's asks of that day (briefs 18-25). Brief 25 writes the files this one imports.

## Context

The owner, 2026-12-02: "Can we somehow develop a cli that generates with claude, maybe a .wzd file and a json? Or only
a JSON? That can be imported easily and edited in the software."

**`.wzd` is already the post's file format, and the only one needed.** A post is stored as its Newspapper Wizard text,
`posts.markup`; the title, description and keywords columns are derived from its `<head>` on every write
([decisions-authoring.md](../../wiki/decisions-authoring.md#the-markup-is-the-source-of-truth), which rejected compiled
JSON as the truth on 2026-08-27). The theme is the one other thing a post carries, and it is a choice made in the app.
So a file to import is a `.wzd` document, and a JSON beside it would only repeat it. The Ward `wzd_` prefix elsewhere in
the estate is unrelated.

**Nothing imports today.** The Posts page (`ui/src/components/posts/PostsIsland.tsx:192-205`) has "New post", which
opens the editor on the starter document. The API's `POST /api/posts` (`api/src/features/posts/routes.ts:68-79`) takes
`{ markup, theme }`, stores any markup (the editor autosaves broken documents too) and refuses only an unknown theme.
With no theme it stores `DEFAULT_THEME` (`core/src/storage/posts.ts:69`), while the editor gives a new post the
Settings default (`EditorIsland.tsx:315-325`).

## Decisions

All settled. None of them is open.

- **An "Import .wzd" button** sits beside "New post" in the Posts doc bar, secondary, with a new `upload` icon in
  `ui/src/components/ui/Icon.tsx`. It opens the system file picker (`<input type="file" accept=".wzd,text/plain"
  multiple>`, hidden, clicked by the button).
- **What is refused.** A file over 256 KB (a post is a few KB; the limit stops a wrong file being stored), a file that
  is not UTF-8 text (read with `new TextDecoder("utf-8", { fatal: true })` over `file.arrayBuffer()`, since
  `File.text()` replaces bad bytes without failing), and a document with no `<body>` after `parse` (it is not a post). Each refusal is a toast naming the
  file and the reason, such as "notes.txt is not a Newspapper post. It has no <body>."
- **What is not refused: lint errors.** A file that parses into a post but has findings (an unknown prop, a missing
  title) is imported and opens in the editor, where the findings list shows them, the same as a post being typed.
- **The stored text is formatted.** The import runs `format()` from `@newspapper/core/wizard` before the POST, so an
  imported post reads like one written in the app (`format` returns unparsable text unchanged).
- **The theme** is the Settings default (`GET /api/settings`, `defaultTheme`), the one a new post gets in the editor.
- **One file opens; several stay.** One file imported opens the new post in the editor. Several are imported in order
  and the page stays on Posts with a toast, "Imported 3 posts.", and the list refreshed. A refused file in a batch does
  not stop the others.
- **The code** is a function `importWzd(file, deps)` in `ui/src/components/posts/importWzd.ts`, its API calls passed in,
  so it tests without a server.

## Files you OWN

- `ui/src/components/posts/PostsIsland.tsx` (the button and the hidden input), `ui/src/components/posts/importWzd.ts`
  and its test (new), `ui/src/components/ui/Icon.tsx` (`upload`)
- `e2e/shots.spec.ts` only if the Posts screens need a new state; `e2e/floor.spec.ts` needs nothing (the button is a
  new Tab stop the Floor already walks)
- The closeout: the outcome note, `corpus/log.md`, `corpus/wiki/status.md`, `corpus/wiki/design-components.md` (the
  post cards part, for the button), `docs/making-a-post.md` (one paragraph on importing a `.wzd` file)

## Files you must NOT touch

- `api/` and `core/` (the route and the parser already do what this needs).
- The editor.

## What to do

1. Before shots of Posts: `SHOTS_DIR=<scratch folder outside the repo> npx playwright test -c
   e2e/playwright.config.ts shots -g posts`.
2. `importWzd.ts` and its tests: a valid file posts formatted markup with the default theme and returns the new id; a
   file with lint errors still posts; a 300 KB file, a file with no `<body>` and a file with invalid UTF-8 are refused
   with their reasons and post nothing; CRLF and a BOM come out as LF without the BOM.
3. The button and the input in `PostsIsland.tsx`, the one-file and several-file behaviour.
4. By hand on the dev server: import `core/src/wizard/samples.ts`'s first sample saved as a `.wzd` file; it opens in the
   editor and renders on the stage.
5. After shots of Posts, 1280×800 light and 390×844 dark.

## Acceptance

- [ ] The tests in step 2 pass; step 4 done.
- [ ] `npx playwright test -c e2e/playwright.config.ts floor -g posts` passes; `npm run check` exits 0 once at the end.
- [ ] Before and after shots named in the outcome note.
- [ ] End move `ready_for_deploy`.

## Owner steps

- `node cli.ts newspapper server` from vps-deploy (a web-only change, but the stack builds the web in its image and has
  no `deploy` phase).

## Owner decisions

- Asked 2026-12-02 (owner): "maybe a .wzd file and a json? Or only a JSON? That can be imported easily and edited in
  the software."
- Settled from the code: `.wzd` only, because it is already the post's stored form; no JSON.
- Controller's calls (owner may overrule): files with lint errors are imported and open with their findings; several
  files import in one go.

## Outcome (2026-12-03)

Built in 7a72697 (the button, the hidden input, `importWzd.ts`, the `upload` icon, seven tests) and 4603ffe (Prettier on the test).

- `importWzd(file, deps)` returns `{ ok, id }` or `{ ok: false, message }`; it never throws. A failed API call is reported as a refusal too ("could not be saved").
- Step 2's tests pass (7 in `importWzd.test.ts`). Step 4 done by hand on a scratch API and dev server with a scratch account and database: the first sample saved as `sample.wzd` opened in the editor at `/?post=1` and drew on the stage; a text file showed the "no `<body>`" toast and posted nothing.
- `floor -g posts` passed (7 tests); `npm run check` exited 0 (typecheck, lint, format:check, conventions, test:gate).
- Shots (outside the repo, in the builder's scratch folder `newspapper-24/`): before in `before/`, after in `after/`, for example `before/posts-light-1280.png` against `after/posts-light-1280.png` and `before/posts-dark-390.png` against `after/posts-dark-390.png`. On a phone the two buttons share one row.
- The e2e Floor and `shots.spec.ts` needed no change.
- Owner step: `node cli.ts newspapper server` from vps-deploy.
