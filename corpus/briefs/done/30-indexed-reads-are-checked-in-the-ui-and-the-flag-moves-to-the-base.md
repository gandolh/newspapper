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

## Outcome (2026-12-16)

Built. `noUncheckedIndexedAccess: true` is in `tsconfig.base.json` and left the `core`, `api`, `cli` and `e2e` tsconfigs; `ui` takes it from the base. The `docs` workspace extends `@docusaurus/tsconfig`, not the base, so it carries its own line in `docs/tsconfig.json`; its `typecheck` passes with it. `tsc --showConfig` shows the flag in all six. Before (2026-12-16, after briefs 28 and 29): `ui` reported 129 errors in 32 files, 54 in 14 source files and 75 in 18 test files (153 in 41 when measured on 2026-12-12, before `core` was done).

- **Source** (no `!` added outside tests): `at(-1)` and a check where a path's last index is read (`edits.ts`, `paths.ts`, `EditorIsland.tsx`, `drop.ts`, `insertion.ts`, `slots.ts`), loops over `entries()` or values (`edits.ts`, `paths.ts`, `drop.ts`, `highlight.ts`'s spans), `charAt` in the tokenizer, a named smallest step in `PreviewPane.tsx` and `LayoutEditor.tsx` where the last factor or scale was read by index, an early return in the two `ResizeObserver` callbacks, and the first and the next row read once in the Reader's `step`. `SourcesPanel.tsx` has a small `SourceStatus` component, so the row's ping is read once; the DOM is the same. A missing slide or node means "nothing selected", as the code already did, with two edge cases no screen reaches: `removeNode` with an empty path used to remove the document's first node (`splice(undefined, 1)`) and now changes nothing, and nudging an empty path used to select `[NaN]` and now does nothing.
- **Tests:** `!` where the line before proves the item is there; the pixel helpers in `SourcePane.wax.test.ts` take a `[number, number, number]` tuple.
- **Lint:** the block `newspapper/no-unnecessary-type-assertion-off` is gone. The rule found one assertion in the whole repo, in `core/src/render/browser.test.ts` (`as unknown as typeof chromium.launch`), which `eslint --fix` removed. The todo `the-rules-and-flags-left-lowered-for-now` held only this rule, so it was deleted.
- **By hand**, in Chromium at 1280×800 against Vite with the browser specs' stubbed API (`stubApi` from `e2e/fixtures.ts`; no API, database or account): selected the first slide's heading (the Inspector showed body > Slide > Heading), moved the third slide to the first place and back to the last, deleted the last slide, and in the layout editor dragged the heading onto the kicker's side, where it became a Row. The source changed as expected after each step; the console showed no error or warning.
- **Checks:** `npm run typecheck` and `npm run lint` exit 0 inside `npm run gate`, which exits 0 with 1159 tests in 105 files, the same as before. `npx playwright test -c e2e/playwright.config.ts` exits 0 (50 passed, the 86 shots skipped without `SHOTS_DIR`).

Owner step: `node cli.ts newspapper server` from vps-deploy, once for 28, 29 and 30.
