# Newspapper

A web app for writing Instagram-style news posts by hand. You write the post in a small markup language, watch each slide set on a live 1080×1080 canvas as you type, and export the slides as JPEGs with a caption.

<p align="center">
  <img src="docs/images/editor.webp" width="100%" alt="The Newspapper editor: the post title in the bar at the top, .wzd markup for a made-up post about Sample City's night trams on the left, slides 1 and 2 of 4 side by side on the stage in the middle, labelled 1/4 and 2/4, and an empty Selection panel on the right">
</p>

**Status:** Personal project with one user. It runs at `/newspapper/`, behind its own sign-in, with "Sign in with Ward" as a second way in. Since the Contact sheet redesign of 2026-11-13, everything on `main` waits for a deploy, the project wiki says: the API's new structure, the slides side by side on the stage, the post title in the doc bar, the full-screen layout editor and Import .wzd (2026-12-02 and 03). Whether production already has the Reader, on `main` since 2026-10-09, is not recorded. The images show `main` on 2026-12-07.

## What it does

- You write a post as a `.wzd` document: a `<head>` with the title, caption and hashtags, then one `<Slide>` per image.
- Every slide of the post redraws on every keystroke, side by side on the stage and labelled 1/3, 2/3. The linter flags an unknown component, a bad prop value or a missing title as you type.
- Double-click a slide to open the layout editor, full screen: drag components in from the palette, drop one on a block's side to make columns, and edit text in place.
- The post's title is edited in the bar at the top; description, keywords, date, caption and hashtags sit behind Post details. Import .wzd on the Posts page opens a file written elsewhere.
- Render screenshots each slide in headless Chromium and writes 1080×1080 JPEGs, `slides.json` and `caption.txt` to `output/YYYY-MM-DD-N/`.
- Publish runs a one-time JPEG optimisation pass. Export ZIP downloads the run, ready to upload by hand.
- The Reader follows your RSS feeds, searches them by keyword and keeps the items you save, with a note, to write from.

The app calls no model, local or remote. You write and edit every post in the editor, and an optional local command can draft one with Claude for you to rewrite; see [Drafting with Claude](#drafting-with-claude). Props choose from the theme's named scales and there is no raw CSS field, so a post cannot drift off its theme. It does not post to Instagram or schedule anything. It is built for a desktop browser; on a phone the screens still fit, with Editor, Posts, Reader and Settings in a bottom bar.

## Screenshots

![Selecting the heading in the source pane and typing "Trams run all night": slide 1 on the stage redraws word by word and the Selection panel shows the heading's fields, then slides 2 and 3 are picked by their labels and their markup is marked in the source](docs/images/editing.gif)

Select text in the source pane and type, and the slide follows. Click a slide's label to select it; its menu moves, adds or deletes it.

![The full-screen layout editor on slide 1 of 4: the component palette on the left with Structure, Content, Accents and Generated groups, the slide in the middle with its heading selected and a Duplicate and Delete toolbar above it, and Done at the top right](docs/images/layout-editor.webp)

The layout editor, opened by double-clicking a slide: components drag in from the palette, and a click selects a block.

![Posts page with Import .wzd and New post at the top and three made-up posts as cards, each with a thumbnail of its latest render, its keywords and Open, Render, Export ZIP, Publish and Delete buttons; the middle card is published, with a red Published stamp and Unpublish in place of Publish](docs/images/posts.webp)

The posts list. Each card shows a thumbnail of the latest render; the middle one has been published.

![The Reader with five made-up feeds grouped by category on the left, the unread items in the middle, and an item about Sample City's night tram timetable open on the right](docs/images/reader.webp)

The Reader, filled with made-up feeds: the feeds by category, the unread items, and one item open with Save to library.

| The four JPEGs one render wrote |
|---|
| ![The rendered slides of the Sample City tram post, one after another: the headline, a three-item list, a big number and a quote](docs/images/slides.gif) |

## How it works

It is three npm workspaces, and dependencies run one way: `ui → api → core`. `core` holds the `.wzd` parser, formatter, linter and compiler, the Chromium renderer, RSS fetching and SQLite storage. The compiler also runs in the browser, so the editor's preview and the final render come from the same code. `api` is a Fastify server on port 3001; it asks for a session (a local account, or Ward when it is configured) on every `/api/*`, `/output/*` and `/uploads/*` request except the health check, and streams search, render and Reader refresh over server-sent events. `ui` is a Vite + React app on port 4321.

```mermaid
flowchart LR
  wzd[".wzd document"] --> compile["compile<br/>(core, also in the browser)"]
  compile --> html["HTML per slide"]
  html --> chromium["headless Chromium"]
  chromium --> jpegs["1080×1080 JPEGs<br/>slides.json, caption.txt"]
  jpegs --> out["publish / ZIP"]
```

More in the wiki: [architecture](corpus/wiki/architecture.md) and [the `.wzd` language](corpus/wiki/markup.md). A walkthrough of writing one post is in [docs/making-a-post.md](docs/making-a-post.md).

## Run it locally

Requires Node 26.15.0 (`.nvmrc`; `nvm use` picks it), the version the container runs, with the npm 11.21.3 that comes with it; `engines` in `package.json` asks for Node >=26 and npm >=11.21.3. The "Sign in with Ward" button is optional and needs Ward's container in `wzd_auth/infrastructure/local`.

```bash
npm install
node node_modules/playwright/cli.js install chromium   # the renderer's browser (Playwright 1.66)
cp .env.example .env              # Ward's seed.mjs fills in the optional Ward keys
SEED_USERNAME=you SEED_PASSWORD=... npm run seed --workspace=api   # your local account
npm run dev                       # API on :3001, UI on :4321
```

Open <http://localhost:4321/newspapper/> and sign in with the account you seeded, or with the Ward button when Ward is configured. A Ward that is down never stops the API or a local sign-in.

`npm install` fetches no browser. The renderer drives the `playwright` package, and `npx playwright` runs `@playwright/test`, the runner of the browser specs in `e2e/`. Both are 1.66.0, so either one's `install chromium` fetches the Chromium that Render uses. The [configuration](corpus/wiki/configuration.md) page lists every env var, and [commands](corpus/wiki/commands.md) lists every npm script, how to run the browser specs, and what each check does not cover.

## Drafting with Claude

`npm run generate` asks Claude for a first draft and saves it as a `.wzd` file. It runs on your machine through your own Claude Code login, on the subscription and never an API key, so Claude Code has to be installed and signed in. Each run spends some of the subscription's quota.

```bash
npm run generate -- "Sample City's trams will run all night from January" --slides 4
npm run generate -- "The council's budget vote" --from notes.txt
```

The command checks each reply with the editor's own parser and linter. When the linter finds an error, it asks again with the findings, three tries in all. The draft goes to `drafts/<date>-<title>.wzd`, which git ignores. Import it from Posts with Import .wzd and read every slide before you render it. The [CLI page](corpus/wiki/cli.md) has the options and the exit codes.

## Project layout

| Path | What lives there |
|---|---|
| `core/` | `@newspapper/core`: the `.wzd` language, the renderer, RSS and the Reader, SQLite storage, uploads |
| `api/` | `@newspapper/api`: the Fastify server, accounts and the session guard, static serving in production |
| `ui/` | `@newspapper/ui`: the Vite + React app (editor, posts, Reader, settings) |
| `cli/` | `@newspapper/cli`: `npm run generate`, which drafts a `.wzd` post with Claude on your machine |
| `e2e/` | Playwright specs on a stubbed API: focus rings, reduced motion, phone widths, the theme switch, screenshots |
| `assets/` | The three slide themes as JSON tokens, and the Inter fonts the renderer loads |
| `docs/` | The Docusaurus docs site, plus the images and guides this README links to |
| `infrastructure/` | Dockerfile and compose file for the container |
| `corpus/` | The project wiki, its work specs, and the change log |

## Docs

- [docs/](docs/README.md): the post walkthrough, the images used here, and how the docs site is built
- Docs site: `/newspapper/docs/`, rendered from `corpus/` on every build
- Project wiki: [corpus/](corpus/index.md), with [status](corpus/wiki/status.md) and [decisions](corpus/wiki/decisions.md); the redesign is in [decisions-ui](corpus/wiki/decisions-ui.md)
- Before trusting a green command here, read [green-because-nothing-ran.md](corpus/wiki/green-because-nothing-ran.md)

## License

MIT, as declared in `package.json`. There is no LICENSE file in the repo yet.
