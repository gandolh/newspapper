---
summary: Since 2026-10-13 newspapper has local accounts again and a "Sign in with Ward" button, on the shared ward-auth library vendored at 1.4.0. Why routePrefix is /api/auth, why the session cookie's Path is the app base, why /uploads stays guarded, what was dropped (the hand-written Ward client, the 503, the dev /ward proxy) and the data caveat (nothing to migrate). Ends with the superseded 2026-08-27 single-account call.
updated: 2026-12-21
---

# Decisions — accounts and Ward sign-in

Ward's local-accounts change (2026-10-13). It revises the Ward-only identity of 2026-09-06
([decisions-security.md](./decisions-security.md#identity-is-wards-and-authority-is-a-grant)).
The estate's reasoning is Ward's own (`decisions-oidc.md` in its corpus); what
follows is only what this app chose.

## Local accounts, Ward as a second way in
_2026-10-13_ — Users, scrypt passwords, lockout and opaque server-side sessions
live in newspapper's own SQLite file, through the vendored library
(`api/vendor/ward/`, hooks in `ui/vendor/ward/`, version 0.2.0, never edited).
"Sign in with Ward" is a code flow with PKCE finished by this server; a first
Ward sign-in creates a local user linked to the Ward account, and nothing is
ever matched by username. Local sign-in never calls Ward, so the app works while
Ward is down. A session that began with Ward is checked against Ward at most
every 30 seconds, so revoking it in Ward's console ends it within that bound; a
Ward that cannot answer refuses it (`ward_unavailable`) and the local session
keeps working. There is **no register page**: an account comes from the seed
script or a Ward grant.

**Rejected:** staying Ward-only. It made a Ward outage a total outage of a
single-editor tool, and the password path gives the owner a way in that does not
depend on another service. **Rejected:** keeping the hand-written Ward client
beside the library: two implementations of one contract, with the older one's
JWKS and introspection machinery and its unpinned `jose`.

**The lockout is back, as the library's.** The 2026-08-27 reasoning (key on the
address, never the username, or a stranger can lock the one owner out of their
own app) is exactly what the library does, so it was adopted rather than
re-argued. It had been removed on 2026-09-06 because there was no credential to
brute-force; there is one again, and Ward's own lockout does not cover it.

## `routePrefix` is `/api/auth`; the cookie's `Path` is the app base
_2026-10-13_ — The dev proxy and Caddy's `handle_path` strip only `/newspapper`,
so the browser's `/newspapper/api/auth/...` is `/api/auth/...` to Fastify, in
both places. The library's default `/auth` would have put the routes at
`/newspapper/auth/...`, outside the API prefix that proxy rules and the seeded
callback (`.../newspapper/api/auth/ward/callback`) rely on.

The cookie's `Path` is the **base** (`/newspapper`), not the API prefix the guide
shows. The editor and the posts list use `<img src="/newspapper/output/...">` and
`/newspapper/uploads/...`, which are guarded and sit beside `/api`; a cookie
scoped to `/newspapper/api` is never sent with them. `fastify.inject` attaches
cookies without regard to `Path`, so no API test can see this. The cost of the
wider path is that the cookie also rides requests for the UI bundle, which are
public. `NEWSPAPPER_BASE` is the one source, read by both the UI build and the
API at runtime. **Rejected:** `Path=/newspapper/api` with `/output/*` made
public, which would reverse a recorded decision to buy a tighter cookie.

## `/uploads/*` stays guarded
_2026-10-13_ — Ward's spec for the change says `/uploads/*` "stays public for headless
rendering, as decided in newspapper's corpus". The corpus decided the opposite
on 2026-09-06
([decisions-security.md](./decisions-security.md#uploads-is-public-api-and-output-are-guarded)):
the render browser reads uploads from disk, so nothing anonymous needs the
route. That decision was kept, and the same guard now covers `/api/*`,
`/output/*` and `/uploads/*` through the library's `isPublic` hook, with the matched-route rule of 2026-10-02 intact (`api/src/plugins/auth/guard.ts`). Opening it is one entry
in that function if the owner decides to.

## Nothing to migrate
_2026-10-13_ — The spec asked for rows keyed by a Ward subject to keep working as
the local id. There are none: v5 dropped `users`, and no table in this schema
ever held a user key (`data.md`). So there is no migration, no placeholder
username and no `createLinkedUser` call in the code. The one existing Ward
operator is created on their first "Sign in with Ward" (`userForSignIn`), or
seeded locally and linked from Settings. If a table ever does carry a user id,
use `createLinkedUser({ subject, id: subject, ... })` as the adoption guide's
section 7 says, with a test.

## Dropped
- `api/src/ward/` as it was (the client, its types, the fake Ward) and
  `GET /api/me`. The library's session probe replaces the route; its test
  seam replaces the fake (`test-support.ts`).
- The 403 for "live session, no `newspapper` grant". Ward's grant is checked at
  Ward: no grant means `access_denied` on the login page. Authority inside the
  app is the role in the local row, and every role opens it.
- The `503` for Ward unreachable. A local session never depended on Ward. A
  Ward-originated one answers 401 with `reason: ward_unavailable`, and the
  login page says to use the password.
- The dev server's `/ward` and `/ward-api` proxy and its `Origin` rewrite. The
  browser goes to Ward's own origin; the app's server talks to Ward through
  `WARD_OIDC_ISSUER`.
- `WARD_PUBLIC_ORIGIN`, `WARD_API_BASE_PATH` and `WARD_APP_KEY`, and `jose`.

## 2026-11-19: ward-auth 1.1.0, and a username can change

The library is vendored at 1.1.0 (it was 0.3.1). Linking and unlinking Ward ask for the local password again, next to each button in Settings. The rename route stays on (the owner, 2026-11-19) and Settings has a Username card. Nothing in the app is keyed by the name: posts, sources and uploads carry no owner, and `GET /api/me` reports the subject beside the name; only the seed script matches by name, so a seed run with the old name after a rename creates a second account. A new or changed name that reads like an existing one (`AIice` against `alice`) answers `username_taken`.

## 2026-12-21: ward-auth 1.3.0, the shared words, the form hook and the origin check

The library is vendored in `api/vendor/ward/` and `ui/vendor/ward/` (1.3.0 then, 1.4.0 since 2026-12-25). The sign-in words come from `authMessages("newspapper")` (the owner's one set for every app; `ui/src/components/auth/messages.ts` re-exports four of its functions), a sign-in cancelled at Ward reads "Sign-in cancelled.", and the sign-in page takes its state and submit from `useSignInForm` (the name is trimmed, an empty field is marked and focused). The API refuses a write that isn't GET, HEAD or OPTIONS, outside `/api/auth`, when `sameOrigin` says no, with a 403 `{ error: "newspapper only accepts changes from its own pages." }`; a caller that sends neither `Origin` nor `Sec-Fetch-Site` passes.

## ~~Access is behind a single account~~ (2026-08-27)

The first auth call, moved here from [decisions.md](./decisions.md) on 2026-12-03.

_2026-08-27_ — Newspapper requires a username and password. One account, one
person.
Rejected: no auth at all (the v3 assumption baked into `PRODUCT.md`). Still
rejected: multi-tenancy, roles, and user management — an authenticated app is
not the same thing as a multi-user one, and this stays single-user.

> **Superseded 2026-09-06 — identity is Ward's.** The account, the password and
> the login page are gone: sign-in is the estate's, and what opens newspapper is
> a `newspapper` grant on a Ward account. It is still single-user in practice
> and still has no roles of its own. The full posture is in
> [decisions-security.md](./decisions-security.md#identity-is-wards-and-authority-is-a-grant).
>
> **Revised 2026-10-13 — local accounts again, Ward as a second way
> in.** The account and the login page are back, on the shared library; it is
> still single-user in practice. The sections above are that change.
