# Task 32: Node 26.15.0 and npm 11.21.3, in the image and locally

**Depends on:** Task 31 (the security updates of 2026-12-12), which brings the `better-sqlite3` that runs on Node 26.

**Builder:** Sonnet: version numbers, and the checks that prove them.

**Before you start:** run `brief-board guide`.

## Context

The newspapper runs on Node 24, which now gets security fixes only. This moves the image, the local setup and the types to Node 26.15.0, with the npm 11.21.3 that comes with it.

Node 26 has been the version with long-term support since 2026-10-28, and it gets fixes until April 2029. Node 24 gets security fixes only, until April 2028. 26.15.0 is the newest 26, a security release from 2026-12-07. It brings npm 11.21.3, so npm needs no step of its own.

## What changes

| What | Where | Now | To |
|---|---|---|---|
| The repo's Node | `.nvmrc` | no file | 26.15.0 |
| The image's Node | `infrastructure/Dockerfile` | `node:24.22.1-bookworm-slim` | `node:26.15.0-trixie-slim` |
| `engines.node` | the root `package.json` | not set | `>=26` |
| `engines.npm` | the root `package.json` | not set | `>=11.21.3` |
| `@types/node` | `package.json` | 25.9.0 | 26.6.12 |

"Now" is what runs on 2026-12-12. Task 31 moves the image to 24.24.0 first, on Debian 13.

## What was tried

On 2026-12-12 a copy of this repo, with the lockfile Task 31 will leave, ran on Node 26.15.0 in a Debian container. `npm ci`, the typecheck and the typecheck with `@types/node` 26.6.12 passed, and npm left the lockfile as it was.

18 web tests failed, all for one reason. Node 26 has its own `localStorage`, which is `undefined` unless Node is given a file for it, and it hides the one the test environment (happy-dom or jsdom) sets up. The app itself is not affected: browsers have their own. These files failed:

- `ui/src/lib/appearance.test.ts`

`execArgv: ["--no-experimental-webstorage"]` under `test` in the Vitest config that runs these files turns Node's version off. With it, all of them passed. Node 24 accepts the flag too.

Two tests of the upload paths and `npm run build`'s format check failed only because of the copy: its folder had another name, and its `package.json` files were not formatted. Built one workspace at a time, `core`, `api` and `ui` passed.

Not tried: the lint, the image, and anything that needs a browser.

## Decisions

All settled. None is open.

- **npm 11.21.3, not 12.** It comes with Node 26. npm 12 comes with Node 27; before that, every image and machine would need an extra install step for it.
- **The exact version in `.nvmrc` and the image.** The two say the same number, so a check on the laptop and a run in the image use the same Node.
- **`engines` says `>=26`.** The repo is tested on 26 only, and npm then warns on an older Node.
- **If something here can't run on 26 and a small change doesn't fix it, stay on 24.24.0.** It has the same security fixes. Undo the version lines, say what failed in the outcome, and write a todo.

## What to do

1. `nvm install 26.15.0`. It installs beside the Node you have and doesn't change the default. Run every command below through `nvm exec 26.15.0`.
2. Set the versions in the table. Then `npm install --ignore-scripts`, and `npm ci`.
3. Add `execArgv: ["--no-experimental-webstorage"]` to the Vitest config that runs the files above.
4. `git grep -nE "Node(\.js)? ?(>= ?)?2[0-5]|node:2[0-5]|24\.2[24]\.[01]" -- '*.md'`: change the lines that say what the repo needs or runs today (README, docs, wiki), and leave the dated ones.
5. Run `npm run gate`, and the docs build in `docs`.
6. Don't build the image: the controller does that after the hand-back.

## Files you OWN

- `.nvmrc`
- The `package.json` files in the table, and their `package-lock.json`
- `infrastructure/Dockerfile`
- The Vitest config, for `execArgv` only
- The lines in README, `docs/` and `corpus/wiki/` that name the Node version, and `corpus/log.md`

## Files you must NOT touch

- The app's source, except where Node 26 or its types force a change. Name each one in the outcome.
- Every other dependency, the lint rules, the compiler's flags and any `.env`.

## Acceptance

- `nvm exec` with no number, at the root, uses 26.15.0.
- `npm ci` and the checks of the last step exit 0 on it, and the number of tests is the same as before.
- The files listed above pass, with no change to the tests themselves.
- The controller's image build passes, the container answers its health check, and `node --version` in it says v26.15.0.
- The controller renders one post in the new image, and its JPEGs look as before.
- The outcome names the owner step: deploy `newspapper`, once for this and Task 31 together.
- `bash corpus/lint.sh` is clean.

## Outcome (2026-12-14)

Built in d131de0: `.nvmrc` says 26.15.0, both `FROM` lines are `node:26.15.0-trixie-slim`, the root `package.json`
has `engines` (`node` >=26, `npm` >=11.21.3), and `@types/node` is 26.6.12 (it brings `undici-types` 8.9.0). The
README's "Run it locally" line and [image.md](../../wiki/image.md) say what runs now. No app source changed: Node 26 and
its types asked for nothing.

- **Node 26's `localStorage`:** `ui/src/lib/appearance.test.ts` failed on Node 26.15.0 before the cure, all 18 tests,
  with `Cannot read properties of undefined (reading 'clear')`. `execArgv: ["--no-experimental-webstorage"]` under
  `test` in the root `vitest.config.ts` (the one config that runs every workspace's tests) fixed it, with no change to
  the test; it passes on Node 24 too.
- **`nvm exec` with no number**, at the root, prints "Running node v26.15.0 (npm v11.21.3)".
- **Checks, all on Node 26.15.0 through `nvm exec 26.15.0`:** `npm ci` exit 0 (the lockfile changed only for
  `@types/node`, `undici-types` and `engines`); `npm run gate` exit 0 (typecheck, lint, format:check, conventions, `test:gate` with `CI=1`, build, corpus lint); the docs build (`npm run docs --workspace=docs`) exit 0 with no broken link.
- **Test count:** 1159 tests in 105 files (one Vitest run covers `core`, `api`, `ui` and `cli`), none skipped, the same as Task 31's 1159 in 105 files.
- **Slides on Node 26:** brief 31's reference post rendered through the built `core/dist` with plain `node` on 26.15.0 (the form the
  controller runs in the image) matches brief 31's after render: 0 differing pixels on all four slides.
- **The image:** the `prod` stage's `FROM` and Playwright `RUN` are now byte for byte gazette's, so the two images
  share the Chromium layers again. ro-housing is paused and stays on its old prefix.
- **Not run here:** the image build, its health check, `node --version` in it and a render inside it: the
  controller's step.

**Owner step:** from the vps-deploy checkout, `node cli.ts newspapper server` (it ships `newspapper-docs` with it),
once for Brief 31 and 32 together.
