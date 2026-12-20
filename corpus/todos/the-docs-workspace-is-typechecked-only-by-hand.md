---
title: The docs workspace is typechecked only by hand
created: 2026-12-16
status: promoted
---

# The docs workspace is typechecked only by hand

Promoted 2026-12-20 to [Task 34](../briefs/todo/34-the-docs-workspace-joins-the-typecheck.md): the docs typecheck joins the root `typecheck`, the comment goes with a function split, and `tsconfig.base.json` stays its own file (the image copies only that one).

Seen while building [brief 30](../briefs/done/30-indexed-reads-are-checked-in-the-ui-and-the-flag-moves-to-the-base.md).
The root `typecheck` script covers `core`, `api`, `cli`, `e2e` and `ui`, but not `docs`, and neither `npm run check`
nor `npm run gate` runs `npm run typecheck -w @newspapper/docs-site`. Brief 30 put `noUncheckedIndexedAccess` into
`docs/tsconfig.json` (it extends `@docusaurus/tsconfig`, not the base), and only a run by hand checks it: the
[green because nothing ran](../wiki/green-because-nothing-ran.md) pattern.

## To decide

Add the docs typecheck to the root `typecheck` script (it costs a `tsc` over the Docusaurus site), or to `gate` only.

## Also seen

- `tsconfig.base.json` could now extend the vendored house-style base: the old reason it didn't (that base turns the
  flag on) is gone with brief 30. The Dockerfile copying one tsconfig file still applies
  ([decisions-tooling.md](../wiki/decisions-tooling.md), the "Types" bullet).
- `ui/src/components/editor/preview/resolve.ts:14` still carries a comment, against house style rule 24.
