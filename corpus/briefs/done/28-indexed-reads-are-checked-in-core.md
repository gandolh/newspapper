# Task 28: Indexed reads are checked in core

**Depends on:** nothing. First of three: [29](../todo/29-indexed-reads-are-checked-in-the-api-and-the-cli.md), then [30](../todo/30-indexed-reads-are-checked-in-the-ui-and-the-flag-moves-to-the-base.md).

**Builder:** Sonnet, with the 34 places in the source read one by one.

**Before you start:** run `brief-board guide`.

## Context

TypeScript can warn when code reads `list[3]` and assumes something is there. The house setting `noUncheckedIndexedAccess` does that, and Newspapper is the repo where it is still off. The owner asked for it on 2026-12-12. Turned on, it finds about 410 places, so it goes in by workspace: `core` first, because the others import it.

## The size (measured 2026-12-12)

`npx tsc --noEmit -p core/tsconfig.json --noUncheckedIndexedAccess`: 205 errors in 32 files, 34 of them in the source and 171 in tests. Most are "possibly undefined" (TS2532, TS18048).

## Decisions

All settled. None is open.

- **In the source, narrow with a guard**: an early return, a `??` with a right default, `at(-1)` and a check, or a loop over values instead of indexes. House style rule 11 allows no `!` in the source. A default that would hide a broken document is wrong: throw what the function already throws for bad input.
- **In tests, `!` is fine** where the line before proves the item is there; an `expect(x).toBeDefined()` or a small `first(list)` helper reads better when a test does it many times. The lint rule stays a warning in tests.
- **The flag goes into `core/tsconfig.json`** for now. Brief 30 moves it to the base.
- **No behaviour changes.** The compiler, the formatter and the renderer give the same output for the same document.

## Files you OWN

- `core/src/**`, `core/tsconfig.json`
- `corpus/wiki/status.md`, `corpus/log.md`

## Files you must NOT touch

- `api/`, `ui/`, `cli/`, `tsconfig.base.json`, `eslint.config.js`

## Acceptance

- `npx tsc --noEmit -p core/tsconfig.json` passes with the flag on.
- `git diff` adds no `!` to a file in `core/src` that isn't a test.
- `npm run check` passes with the same number of tests, Chromium ones included.

## Outcome (2026-12-15)

Built. `noUncheckedIndexedAccess` is on in `core/tsconfig.json` and `npx tsc --noEmit -p core/tsconfig.json` exits 0 (205 errors before, 34 in the source, 171 in tests). Source: guards and `??` defaults that keep today's result (`safe-url.ts`, `feed-items.ts`, `interpreter.ts`, `parse.ts`, `bindings.ts`, `compile.ts`, `format.ts`, `lint.ts`, `ast.ts`), loops over `entries()` in `render/index.ts` and `util/concurrency.ts`, and one new helper, `typographyToken(component, size)` in `wizard/components/style.ts`, which throws when a component has no typography scale; the nine places that read the scales table now call it. `WzdSyntaxError` throws a plain error when built with no diagnostics (it used to hit a TypeError). The diff adds no `!` to a source file outside tests; the tests carry `!` (a warning in lint). Core tests: 619 passed. The one gate for briefs 28 and 29 together, `npm run check`, exits 0 with 1159 tests in 105 files, the same as before. Owner step: `node cli.ts newspapper server` from vps-deploy, once with 29 and 30.
