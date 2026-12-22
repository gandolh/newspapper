# Newspapper docs

Start with the [main README](../README.md). This folder does two jobs. It holds the guides and images the README links to, and it is the `@newspapper/docs-site` workspace that builds the docs site.

| File | What it covers |
|---|---|
| [making-a-post.md](making-a-post.md) | One post from the editor to a ZIP: writing `.wzd`, images, the Reader, render, publish, export |
| [user-flows.md](user-flows.md) | The three main flows as charts, failures included: writing and publishing a post, from an article to a post, bringing in a `.wzd` file |
| [images/](images/shots.md) | Screenshots and GIFs used in the README, and how each was made |

## The docs site

`/newspapper/docs/` is a Docusaurus site built from this folder. Almost all of it is rendered from the project wiki: `scripts/sync-corpus.mjs` renders every `corpus/wiki/` page, plus `corpus/log.md`, into `docs/wiki/` (gitignored) on every build. It discovers the pages rather than reading a list, so a new wiki page is published without anyone remembering to add it; a page kept back on purpose goes in the script's `DENY` set, which is empty. `diagrams/pipeline.json` compiles to `static/diagrams/pipeline.html` through archify when it is installed (the HTML is committed, so the build works without it). The one page written by hand is `docs/index.mdx`. Edit the corpus, never `docs/wiki/`.

```bash
npm run docs --workspace=docs    # sync, diagrams, then docusaurus build into docs/dist/
npm run typecheck --workspace=docs
```

The base path is set in `docusaurus.config.ts` (`DOCS_BASE` overrides it), the sidebar in `sidebars.ts`, and The Mechanical theme in `src/css/custom.css`. A synced page that is not in `sidebars.ts` is built and linked but not listed, so add new wiki pages there. vps-deploy publishes `docs/dist/` to `/newspapper/docs/` together with the app. It does not build the site, so run the command above first. To preview, serve `docs/dist/` under `/newspapper/docs/` with any plain static server; `docusaurus serve` breaks the hashed font URLs and search on this site's trailing-slash routes.

The package has no `"type": "module"`, unlike the app's three workspaces, because Docusaurus's build fails with it ([why](../corpus/wiki/decisions-tooling.md#the-docs-workspace-is-the-one-package-without-type-module)).

Pages worth knowing, on the site and as wiki source:

| Page | Site | Source |
|---|---|---|
| Overview | `/wiki/overview/` | [corpus/wiki/overview.md](../corpus/wiki/overview.md) |
| Architecture | `/wiki/architecture/` | [corpus/wiki/architecture.md](../corpus/wiki/architecture.md) |
| The `.wzd` markup | `/wiki/markup/` | [corpus/wiki/markup.md](../corpus/wiki/markup.md) |
| Configuration and local sign-in | `/wiki/configuration/` | [corpus/wiki/configuration.md](../corpus/wiki/configuration.md) |
| npm scripts and ports | `/wiki/commands/` | [corpus/wiki/commands.md](../corpus/wiki/commands.md) |
| HTTP API | `/wiki/api/`, `/wiki/api-renders/`, `/wiki/api-reader/` | [corpus/wiki/api.md](../corpus/wiki/api.md), [api-renders.md](../corpus/wiki/api-renders.md), [api-reader.md](../corpus/wiki/api-reader.md) |
| Data | `/wiki/data/`, `/wiki/data-reader/`, `/wiki/migrations/` | [corpus/wiki/data.md](../corpus/wiki/data.md), [data-reader.md](../corpus/wiki/data-reader.md), [migrations.md](../corpus/wiki/migrations.md) |
| Decisions | `/wiki/decisions/` | [corpus/wiki/decisions.md](../corpus/wiki/decisions.md) |
| Green because nothing ran | `/wiki/green-because-nothing-ran/` | [corpus/wiki/green-because-nothing-ran.md](../corpus/wiki/green-because-nothing-ran.md) |

Going deeper: the [project wiki](../corpus/index.md) has every page, the status, the decisions and the log of how the app was built.
