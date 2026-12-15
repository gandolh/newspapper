# Task 30: Indexed reads are checked in the UI, and the flag moves to the base

**Depends on:** [28](../done/28-indexed-reads-are-checked-in-core.md) and [29](../done/29-indexed-reads-are-checked-in-the-api-and-the-cli.md).

**Builder:** Opus: the editor's selection and drag code is index arithmetic.

**Before you start:** run `brief-board guide`.

## Context

The last of three briefs that turn on TypeScript's check for reads like `list[3]` ([28](../done/28-indexed-reads-are-checked-in-core.md) has the why and the rules). The UI is the biggest share of the source. When it is done the setting moves to the one shared file, and the lint rule that had to stay off without it comes back.

## The size (measured 2026-12-12)

`ui`: 153 errors in 41 files, 78 in the source and 75 in tests.

## Decisions

All settled. None is open.

- **Brief 28's rules hold.** In the editor, a slide or a node that isn't there means "nothing selected", the state the code already has.
- **`noUncheckedIndexedAccess: true` goes into `tsconfig.base.json`** and leaves the four workspace files. The `docs` workspace reports none today and takes it too.
- **`@typescript-eslint/no-unnecessary-type-assertion` comes back:** delete the block `newspapper/no-unnecessary-type-assertion-off` in `eslint.config.js` and fix what it finds with `eslint --fix`, then by hand.

## Files you OWN

- `ui/src/**`, `ui/tsconfig.json`, `tsconfig.base.json`, the flag's line in the other `tsconfig.json` files
- `eslint.config.js` (that one block), and the assertions the rule finds in any workspace
- `corpus/todos/the-rules-and-flags-left-lowered-for-now.md` (its only item goes, so it closes), `corpus/wiki/decisions-tooling.md` if it names the flag, `corpus/wiki/status.md`, `corpus/log.md`

## Files you must NOT touch

- The look of any screen, the design tokens, `assets/`

## Acceptance

- `npm run typecheck` and `npm run lint` pass with the flag in the base and the rule on.
- The browser specs pass: `npx playwright test -c e2e/playwright.config.ts`.
- By hand in the editor: select a block, move a slide to the first and the last place, delete the last slide, drag a block in the layout editor. Nothing throws in the console.
- `npm run gate` passes.

## Owner steps

- Deploy Newspapper.
