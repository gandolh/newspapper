# Task 29: Indexed reads are checked in the API and the CLI

**Depends on:** [28](28-indexed-reads-are-checked-in-core.md): both import `core`, so its errors show here until it is done.

**Builder:** Sonnet.

**Before you start:** run `brief-board guide`.

## Context

The second of three briefs that turn on TypeScript's check for reads like `list[3]` ([28](28-indexed-reads-are-checked-in-core.md) has the why and the rules). This one covers the API, the local `generate` command and the browser specs.

## The size (measured 2026-12-12, before brief 28)

- `api`: 51 errors in 18 files, 35 in the source and 16 in tests.
- `cli`: 35, and `e2e`: 2. Some of these are `core`'s and go with brief 28.

## Decisions

All settled. None is open.

- **Brief 28's rules hold**: guards in the source, `!` only in tests, no behaviour change.
- **In a route, a missing row answers what the route answers today** for something not found. No new error shape.
- **The flag goes into `api/tsconfig.json`, `cli/tsconfig.json` and `e2e/tsconfig.json`** for now. Brief 30 moves it to the base.

## Files you OWN

- `api/src/**`, `cli/src/**`, `e2e/**`, and their three `tsconfig.json`
- `corpus/wiki/status.md`, `corpus/log.md`

## Files you must NOT touch

- `core/`, `ui/`, `tsconfig.base.json`, `eslint.config.js`, the database schema

## Acceptance

- `npm run typecheck` passes with the flag on in `core`, `api`, `cli` and `e2e`.
- `git diff` adds no `!` to a source file that isn't a test.
- `npm run check` passes.

## Owner steps

- Deploy Newspapper after brief 30, once for all three.

## Outcome (2026-12-15)

Built. The flag is on in `api/tsconfig.json`, `cli/tsconfig.json` and `e2e/tsconfig.json`; `npm run typecheck` exits 0 with it on in `core`, `api`, `cli` and `e2e` (the `ui` typecheck passes without the flag, as brief 30 will change). Before: 17 errors in `api`, 13 in `cli`, 2 in `e2e` (`core`'s were gone with brief 28). Source: `api/src/plugins/static.ts` (`?? ""` on the URL split, same route result), `cli/src/generate.ts` (`unfence` reads the capture group with `?? text`), `e2e/fixtures.ts` (a fixture throws if a source is missing). No new `!` in a source file; the rest is `!` in tests. No route answers differently. API and CLI tests: 194 passed. The one gate for briefs 28 and 29, `npm run check`, exits 0 with 1159 tests in 105 files, as before. Owner step: `node cli.ts newspapper server` from vps-deploy, once with 28 and 30.
