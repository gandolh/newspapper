# Task 34: The docs workspace joins the typecheck

**Depends on:** nothing.

**Builder:** Sonnet: one script line, one function split, and the wiki lines that describe them.

**Before you start:** run `brief-board guide`.

Filed 2026-12-20 from the todo [the-docs-workspace-is-typechecked-only-by-hand](../../todos/the-docs-workspace-is-typechecked-only-by-hand.md),
seen while building [Task 30](../done/30-indexed-reads-are-checked-in-the-ui-and-the-flag-moves-to-the-base.md).

## Context

The root `typecheck` script (`package.json:28`) runs `tsc` over `core`, `api`, `cli`, `e2e` and `ui`, but not
`docs`. `npm run check` and `npm run gate` run that script, so `npm run typecheck -w @newspapper/docs-site` only runs
by hand. Task 30 put `noUncheckedIndexedAccess` into `docs/tsconfig.json` (it extends `@docusaurus/tsconfig`, not the
base), and nothing checks it: the [green because nothing ran](../../wiki/green-because-nothing-ran.md) pattern.

Measured on 2026-12-20: `npm run typecheck -w @newspapper/docs-site` exits 0 in about 2 s.

The todo saw two smaller things:

- `ui/src/components/editor/preview/resolve.ts:14` carries a comment, `// fall through to the per-declaration
  pass`, in an otherwise empty `catch`, against house style rule 24.
- `tsconfig.base.json` could extend the vendored house-style base now that Task 30 turned the flag on. Looked at on
  2026-12-20: the other reason in [decisions-tooling.md](../../wiki/decisions-tooling.md) (the "Types" bullet) still
  holds. The image copies the workspaces and this one file, so extending the vendored base would mean copying
  `vendor/house-style/` into the image too, and that base also brings `target` ES2023 and `module` NodeNext, which
  the workspaces would then have to override. Nothing would change for the code.

## Decisions

All settled. None is open.

- **The docs typecheck goes into the root `typecheck` script**, at its end:
  `&& npm run typecheck -w @newspapper/docs-site`. So `check`, `gate` and a plain `npm run typecheck` all run it.
  Rejected: `gate` only, because `check` is the gate builders run before every hand-back, and 2 s is cheap.
- **The comment goes by moving the per-declaration pass into its own function**, `resolvePerDeclaration(style,
  theme)`, which the `catch` returns. No empty block is left, so `no-empty` has nothing to flag, and the name says
  what the comment said.
- **`tsconfig.base.json` stays Newspapper's own file.** No change; the "Types" bullet in `decisions-tooling.md` gets
  one sentence saying the flag no longer separates the two bases and the image's single file is why it stays.

## What to do

1. `package.json`: the docs typecheck at the end of `typecheck`.
2. `resolve.ts`: split the function as above; behaviour unchanged. Run the file's tests (or the ui tests if the file
   has none of its own).
3. `decisions-tooling.md`: the sentence above; the wiki line that lists what `typecheck` covers; and the `npm run
   check` line in `CLAUDE.md` ("typecheck (core, api with tests, cli, ui)"), which gets docs.
4. Prove the new step bites: add an indexed read that the flag rejects to a file under `docs/` in your working tree,
   see `npm run typecheck` fail on it, then undo it.
5. `npm run gate` once at the end.

## Files you OWN

- `package.json` (the `typecheck` script only), the `npm run check` line in `CLAUDE.md`
- `ui/src/components/editor/preview/resolve.ts`
- `corpus/wiki/decisions-tooling.md`, the page that lists what `typecheck` covers, `corpus/wiki/status.md`,
  `corpus/log.md`

## Files you must NOT touch

- `tsconfig.base.json`, `docs/tsconfig.json`, the Dockerfile
- `vendor/house-style/` (a generated copy)

## Acceptance

- `npm run typecheck` runs the docs workspace (its output shows `@newspapper/docs-site`), and fails on step 4's
  planted read.
- `grep -n "//" ui/src/components/editor/preview/resolve.ts` finds no comment.
- `npm run gate` exits 0.
- `bash corpus/lint.sh` is clean.
- The outcome names no owner step: nothing that ships changes behaviour.
