---
title: typedoc keeps minimatch 10
created: 2026-12-14
status: promoted
---

# typedoc keeps minimatch 10

Promoted 2026-12-15 to [task 33](../briefs/todo/33-the-docs-site-drops-typedoc.md): the owner chose to drop typedoc.

Brief 31 meant to lift `typedoc`'s `minimatch` to ^11.0.12 with an override, for GHSA-g3hv-75wg-m249 and
GHSA-c859-jr93-m5j4. The override broke `npm run docs --workspace=docs`: typedoc 0.28.20, the newest, calls
`minimatch`'s `matchOne`, which minimatch 11 made private (`TypeError: mini.matchOne is not a function`). The override
is left out, the lockfile nests minimatch 10.2.6 under `typedoc`, and `npm audit` reports the two moderate findings.
They are accepted, with the reason, in [dependencies.md](../wiki/dependencies.md).

Close this when a typedoc release accepts minimatch 11: update typedoc in `docs/package.json`, drop the nested
`node_modules/typedoc/node_modules/minimatch` entry from the lockfile, check that `npm audit` reports 0 and
`npm ls minimatch` is clean, and run the docs build.
