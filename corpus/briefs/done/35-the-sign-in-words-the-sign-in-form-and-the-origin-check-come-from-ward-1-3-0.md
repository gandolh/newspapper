# Task 35: The sign-in words, the sign-in form and the origin check come from Ward 1.3.0

**Depends on:** wzd_auth task 15 (ward-auth 1.3.0).

**Builder:** Sonnet: two vendored copies, the messages module rewritten on the library with its two importers and its test, the sign-in form on its hook and an origin check on the API's writes.

**Before you start:** run `brief-board guide`.

Filed 2026-12-21 by my-personal-skills' third look at shared code.

## Context

Ward's library 1.3.0 (wzd_auth task 15; its `CHANGELOG.md` entry is the contract) adds three things that the
apps each copied around it:

- `authMessages(appName)` in `ward-auth-react.js`: the sign-in words every app now shares, with the app's name in
  them. It returns `waitText`, `loginMessage`, `wardSignInMessage`, `sessionReasonMessage` and `accountMessage`. The
  owner chose one set for every app on 2026-12-21.
- `useSignInForm({ pending, login, onSignedIn })` in `ward-auth-react.js`: the sign-in form's state and its submit
  (the name trimmed, the first empty field focused and marked, the password cleared and focused after a refusal).
  It renders nothing.
- `sameOrigin(request, publicOrigin)` in `ward-auth.js`: the origin check behind Ward's own routes.

Moving from 1.1.0 also brings 1.2.0. A sign-in cancelled at Ward now comes back as `cancelled` rather than as
`access_denied`, and the shared words say "Sign-in cancelled." for it.

newspapper's side, as of 2026-12-21:

- `api/vendor/ward/` and `ui/vendor/ward/` hold ward-auth 1.1.0.
- `ui/src/components/auth/messages.ts` exports `authMessage(error, context)`, with the contexts `login`, `password`, `ward` and `username`, and `reasonMessage(reason)`. `auth/LoginIsland.tsx` and `settings/AccountSection.tsx` import them, and `messages.test.ts` tests them. Its sentences have drifted from the shared set.
- `LoginIsland.tsx` has a submit of its own (it clears the password after a refusal).

## Decisions

All settled. None is open.

- **The copies:** from the wzd_auth checkout, `npm run vendor -- <this repo>/api/vendor/ward`, then the
  same for `ui/vendor/ward`. Never edit them; a newer version is vendored over them.
- **`ui/src/components/auth/messages.ts`** becomes `export const { loginMessage, wardSignInMessage,
  sessionReasonMessage, accountMessage } = authMessages("newspapper");`. `authMessage`, `reasonMessage` and the
  `AuthContext` type go.
- **`LoginIsland.tsx`**: the notice takes `sessionReasonMessage` in place of `reasonMessage`, for the session's reason
  and then the URL's, as today. The shown error takes `loginMessage(error)` when the sign-in failed, and
  `wardSignInMessage(ward.error)` otherwise.
- **`AccountSection.tsx`**: the session's error (line 37 today) takes `loginMessage`. Every call with the `password`,
  `username` or `ward` context takes `accountMessage`.
- **`messages.test.ts`** is rewritten to check the module is the shared set under newspapper's name, with three
  cases: a login code, an account code with the name in it, and `cancelled`. The library tests the rest.
- **The words users read** change to the shared set (wzd_auth task 15's table), and `cancelled` gets
  "Sign-in cancelled.".
- **The sign-in island moves to the shared form** (owner, 2026-12-21). `LoginIsland.tsx` takes its state from
  `useSignInForm({ pending, login: (name, password) => { ward.reset(); return login(name, password); } })`, which
  replaces its `username` and `password` state and `handleSubmit`. The name is now trimmed and an empty field marked
  and focused; a refused password is cleared, as today, and focused.
  The two hints for an empty field are new here: "Enter your username." and "Enter your password." under their
  fields, in the style the page uses for a field's error, with `aria-invalid` on the field and the hint tied to it
  by `aria-describedby`. Typing in the marked field clears its hint (the hook does that).
- **The origin check (owner, 2026-12-21):** `api/src/plugins/auth/index.ts` adds an `onRequest` hook after
  `wardAuth`, as the other Ward apps do: a request whose method isn't GET, HEAD or OPTIONS, on a route outside
  `AUTH_ROUTE_PREFIX` (Ward guards its own), is refused when `!sameOrigin(request, publicOrigin)`, with `sameOrigin`
  imported from the API's `vendor/ward/ward-auth.js`. The refusal is a 403 in the shape the API's other refusals use
  (`src/plugins/errors.ts`), saying "newspapper only accepts changes from its own pages.", and it is logged at `warn`
  with the method and URL. A caller that sends neither header (the CLI, scripts) passes. The CORS entry for the dev
  server stays; the dev UI reaches the API through its proxy, as Ward's own routes already require.
- **Tests:** a test that asserts a sentence that changed gets the new sentence, and nothing else in it changes. Every
  other test, e2e included, passes unchanged. `npm run check` runs no e2e, so grep `e2e/` for each sentence that
  changed as well.
- **Nothing else changes:** routes, payloads, the rest of the markup, styles and every word outside the sign-in and
  account messages, the two hints and the refusal.

## Files you OWN

- `api/vendor/ward/` and `ui/vendor/ward/` (generated)
- `ui/src/components/auth/messages.ts` and `messages.test.ts`, `ui/src/components/auth/LoginIsland.tsx`, `api/src/plugins/auth/index.ts` (the hook) and a test for it (a POST with
  a foreign `Origin` refused with 403; same origin and no header pass), `ui/src/components/settings/AccountSection.tsx` (the message calls only)
- other test files, only for a sentence that changed
- `corpus/wiki/` lines that name the Ward version or where the sign-in words live, `corpus/log.md`

## Files you must NOT touch

- the API's routes, the vendored copies by hand, other components, other repos

## Steps

1. Vendor ward-auth 1.3.0 into both folders.
2. Rewrite the messages module and its test, the calls in its two importers, the sign-in island, then add the origin
   check, as decided.
3. Update only the other test sentences that changed; `npm run check` (its `test:gate` included); then the build.

## Acceptance

- [ ] `npm run check` exits 0, and `git diff --stat` lists no test file other than `messages.test.ts` and those asserting a changed sentence.
- [ ] `api/vendor/ward/README.md` and `ui/vendor/ward/README.md` name ward-auth 1.3.0.
- [ ] `grep -rnw -e authMessage -e reasonMessage ui/src` finds nothing.
- [ ] `grep -n "sameOrigin" api/src/plugins/auth/index.ts` finds the import and its use.
- [ ] The UI build and the API build exit 0.
- [ ] `bash corpus/lint.sh` passes.

## Owner steps

- `node cli.ts newspapper all` from the vps-deploy checkout: the server's copy and the web client both change.

## Owner decisions

- 2026-12-21, owner: one set of sign-in words for every app, with the app's name in them; a sign-in cancelled
  at Ward reads "Sign-in cancelled.". The form hook and the origin check are task 15's technical calls.

## Outcome

Built 2026-12-21. ward-auth 1.3.0 is vendored in `api/vendor/ward/` and `ui/vendor/ward/`. `messages.ts` is `authMessages("newspapper")` destructured; `authMessage`, `reasonMessage` and `AuthContext` are gone. `LoginIsland.tsx` takes its state from `useSignInForm` (hints "Enter your username." and "Enter your password." through `Input`'s `error` prop, with `aria-invalid`), `AccountSection.tsx` calls `accountMessage` and `loginMessage`. `api/src/plugins/auth/index.ts` has the `onRequest` origin check; three new tests in `auth.test.ts` cover a foreign `Origin` and `Sec-Fetch-Site` refused with 403, own origin and no headers passing, and a GET untouched.

Beyond the brief: `ui/src/lib/auth.ts` re-exports `useSignInForm`; `Input.tsx` now extends `ComponentPropsWithRef<"input">` so the hook's refs reach the input (nothing else in it changed); `LoginIsland.test.tsx`'s `@/lib/auth` mock gains the real `useSignInForm`. Test sentences changed in `LoginIsland.test.tsx` (access_denied, Ward unreachable) and `AccountSection.test.tsx` (not your current password, wait 42 seconds). `e2e/` holds none of the changed sentences. `npm run check` exits 0 (the first run hit a load timeout in `base-urls.test.ts`, which passed on the rerun). API and UI builds exit 0. Image build and health check are the controller's step.
