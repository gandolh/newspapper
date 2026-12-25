# Newspapper

A web app for writing Instagram-style news posts by hand. You type in a small markup language, see every slide set as
you type, and export square JPEGs with a caption.

<p align="center">
  <img src="docs/images/editor.webp" width="100%" alt="The editor: the post's markup on the left, slides 1 and 2 of 4 about Sample City's night trams on the stage in the middle, and an empty Selection panel on the right">
</p>

**Status:** Personal tool with one user, live. The [status page](corpus/wiki/status.md) says what was built when, and
what still waits for a deploy.

## What it does

- A post is one text file in `.wzd` markup: a head with the title, caption and hashtags, then a `<Slide>` for each
  picture. All slides redraw on every keystroke, and mistakes are pointed out as you type.
- Double-click a slide to arrange it by hand. You drag parts in, put them side by side and edit the text in place.
- Render takes a picture of each slide in a headless browser and writes 1080×1080 JPEGs plus the caption. Export ZIP
  downloads them, ready to upload.
- A reader follows your news feeds, searches them, and keeps what you save with a note, so you have something to write
  from.

The app calls no model and writes nothing for you. There's one optional command, [below](#drafting-with-claude), that
drafts a post with Claude for you to rewrite. Sizes and colours come from the theme's fixed scales, with no raw CSS, so
every post looks like it belongs with the others. Newspapper doesn't post to Instagram and doesn't schedule anything.

## Screenshots

![The heading of slide 1 is retyped in the markup as Trams run all night, and the slide follows word by word; then slides 2 and 3 are picked by their labels and their markup lights up](docs/images/editing.gif)

| Arranging a slide | What a render writes |
|---|---|
| ![The layout editor full screen: a palette of parts on the left, slide 1 with its heading selected, and Duplicate and Delete above it](docs/images/layout-editor.webp) | <img src="docs/images/slides.gif" width="420" alt="The four rendered slides one after another: a headline, a list of three things that change, the number 96 and a quote"> |

| The posts | The reader |
|---|---|
| ![Three posts as cards with thumbnails, one stamped Published, each with Open, Render, Export ZIP and Publish](docs/images/posts.webp) | ![The reader: feeds by category, the unread items, and one item open with Save to library](docs/images/reader.webp) |

Sample City, its feeds and its trams are made up. [docs/images/shots.md](docs/images/shots.md) has the recipe.

## How it works

```mermaid
flowchart LR
  wzd[".wzd document"] --> compile["compile<br/>(core, also in the browser)"]
  compile --> html["HTML per slide"]
  html --> chromium["headless Chromium"]
  chromium --> jpegs["1080×1080 JPEGs<br/>slides.json, caption.txt"]
  jpegs --> out["publish / ZIP"]
```

The preview and the final pictures come from the same compiler, which runs in the browser and on the server. `ui`
depends on `api`, `api` on `core`, and never the other way round. Everything is kept in one SQLite file. The wiki has
the [architecture](corpus/wiki/architecture.md) and [the language](corpus/wiki/markup.md), and
[docs/making-a-post.md](docs/making-a-post.md) walks through one post.

## Run it locally

You need Node 26 and npm 11.21.3 or later.

```bash
npm install
npx playwright install chromium   # the browser that renders the slides
cp .env.example .env
SEED_USERNAME=you SEED_PASSWORD=... npm run seed --workspace=api   # your account
npm run dev
```

Open <http://localhost:4321/newspapper/>. The API is on port 3001. "Sign in with Ward" is optional. Every setting is in
[configuration](corpus/wiki/configuration.md) and every script, the browser tests included, in
[commands](corpus/wiki/commands.md).

## Drafting with Claude

`npm run generate` asks Claude for a first draft and saves it as a `.wzd` file in `drafts/`, which git ignores. It runs
on your machine through your own Claude Code login and spends some of that subscription's quota.

```bash
npm run generate -- "Sample City's trams will run all night from January" --slides 4
npm run generate -- "The council's budget vote" --from notes.txt
```

Each reply goes through the editor's own checks, and Claude gets three tries to pass them. Import the file on the Posts
page and read every slide before you render it. [corpus/wiki/cli.md](corpus/wiki/cli.md) has the options.

## Project layout

| Path | What lives there |
|---|---|
| `core/` | The language, the renderer, feeds, storage |
| `api/` | The server, accounts, uploads |
| `ui/` | The editor, posts, reader and settings |
| `cli/` | `npm run generate` |
| `e2e/` | Browser tests |
| `assets/` | The slide themes and their fonts |
| `infrastructure/` | The Dockerfile and compose file |
| `docs/` | Guides, the docs site, and the images used here |
| `corpus/` | The project's wiki and the briefs that built it |

## Docs

- [docs/](docs/README.md): making a post, the main flows as charts, the docs site
- [corpus/](corpus/index.md): decisions, the data, where things stand
- [green-because-nothing-ran.md](corpus/wiki/green-because-nothing-ran.md): read it before you trust a passing check here

## License

No license file yet. `package.json` declares MIT.
