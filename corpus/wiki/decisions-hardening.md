---
summary: Three hardening calls — server-side fetches of feed-chosen URLs go to public addresses only (2026-10-02; since 2026-11-06 the connection itself goes only to a checked address, closing DNS rebinding), and a 5xx never shows the caller the exception's text (2026-10-02; until 2026-11-11 it held only for routes registered after the handler), and `domutils` 4.1 reaches the docs build through a small package of our own, `vendor/domutils-compat/` (2026-12-24), with the two steps that put it in the lockfile and the day it goes.
updated: 2026-12-24
---

# Decisions — hardening

Split out of [decisions-security.md](./decisions-security.md) on 2026-10-13 to
keep that page under the size cap.

## Server-side fetches of feed-chosen URLs go to public addresses only

_2026-10-02_ — Feed URLs and item links are fetched through
`core/src/scrape/safe-url.ts`:
- http(s) only;
- every resolved address must be public (private, loopback, link-local, CGNAT
  and IPv4-mapped forms are refused);
- redirects are followed by hand, with the check repeated per hop;
- bodies are capped (2 MB for articles, 10 MB for feeds).

Rejected: **trusting the feed host.** Sources are operator-added, but item
links are third-party. Rejected: `redirect: 'follow'`, since one public 302 is
all it takes to reach loopback.

**Revisited 2026-11-06: the connection goes only to an address that was
checked.** The 2026-10-02 version accepted a residual: the check ran at
resolve time, and `fetch` resolved the name again when it connected, so a
feed's DNS with a short TTL could answer a public address to the check and a
private one to the connection. A feed decides what newspapper fetches without
anyone pasting a link, so the owner chose to close it. Each request now goes
through `node:http`/`node:https` with `vettingLookup` as its `lookup`: the
connection resolves the host once, every address must pass the same check,
and the socket gets only those. TLS still checks the certificate against the
host name; a literal IP host is never resolved, so there is nothing to rebind;
kept-alive sockets live in the module's own agents, so each was opened through
the check. `vetUrl` stays as the early refusal, so a refused URL still opens
no socket, and a connect-time refusal makes `safeFetch` return `null`, the
same as one at resolve time. The same day, IPv6 forms that carry an IPv4
address (NAT64 `64:ff9b::/96`, IPv4-compatible `::/96`, and the hex form of
IPv4-mapped) are judged as that IPv4 address, and 6to4 (`2002::/16`) is
refused outright. Rejected: the `undici` package, whose `Agent` would let
`fetch` take the lookup (Node bundles undici but does not export it); the
owner preferred a small adapter here to one more dependency. Why the requests
use `node:http` rather than `fetch` is in
[decisions-engineering.md](./decisions-engineering.md#scrape-requests-use-nodehttp-not-fetch).

## A 5xx never shows the caller the exception's text

_2026-10-02_ — The global error handler answers any `>= 500` with
`{ "error": "Internal Server Error" }` and logs the real error. A deliberate 4xx
keeps its message. Rejected: echoing `err.message` for everything, which leaked
SQL fragments, file paths and null-dereference text.

_2026-11-11_ — **It held only for routes registered after it.** The handler was
set on the root after the route plugins, and a plugin registered earlier keeps
the handler it was created with: Fastify's default, which sends a 500's
message. So every route's 500 sent its text (`Post NaN not found`, SQLite's
`datatype mismatch`) and Fastify's own 400s their four-field body; the test
passed because it added its own route after the handler. Since 2026-11-11 the
handler is `api/src/plugins/errors.ts`, wrapped in `fastify-plugin` and
registered first, and `app.test.ts` proves it on a real route.

## The docs build takes `domutils` 4.1 through a package of our own

_2026-12-24_ (owner: a troublesome package is replaced, or we write a small one
of our own, before it is accepted) — `domutils` up to 4.0.2 has six advisories,
two of them high, about deep and wide documents. They are fixed in 4.1.0, and no
release of the packages that bring it in asks for that line. Only the docs site
uses it: `cheerio` (the blog plugin and the search plugin), `svgo`, and
`renderkid` under `html-webpack-plugin`. Nothing in `core`, `api`, `ui` or `cli`
does.

`vendor/domutils-compat/` stands in for it: 29 lines that export everything the
fixed `domutils` exports, plus the seven names the 4 line dropped. The real
package is installed as `domutils-upstream`, so `npm audit` still checks its true
name and version. The four files are a copy and are not edited here; the lockfile
pins the `^4.1.2` in them. Its tests are at its source, the skill library's
`corpus-docs-site` skill.

**Two steps put it in the lockfile, in this order, and npm writes it:**

1. **The override alone.** `"domutils": "^4.1.2"` under `overrides`, then
   `npm install` and `npm update domutils`. One `domutils` at 4.1.2 is left and
   no nested copy. Here `npm install` by itself moved nothing.
2. **The folder.** `"domutils": "file:./vendor/domutils-compat"` under the root's
   `dependencies`, the override as `"$domutils"`, then `npm install` twice.

**The proof is `npm ls domutils`,** exit 0 with every user on
`./vendor/domutils-compat`. Both changes in one step can write links to folders
that don't exist, and `npm audit` is clean over that lockfile too.

Rejected: **a plain override to 4.1**, whose docs build fails with
`adapter.isTag is not a function`; **accepting the advisories**; **a `domutils`
written here**, about 21 functions to keep fast and correct ourselves.

**The day it goes:** when `cheerio`, `cheerio-select`, `css-select`,
`htmlparser2` and `renderkid` ask for `domutils` 4.1 or newer themselves, the
dependency, the override, the folder, the Dockerfile's `COPY` line and knip's
`ignoreDependencies` entry are removed together.
