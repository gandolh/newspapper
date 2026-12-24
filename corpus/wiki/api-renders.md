---
summary: The API's render side — GET /api/renders with its `current` flag, the render route over SSE, which older renders it removes, what a deleted post leaves on the disk, Publish (when it answers 409 and why it looks at the text twice) and Export ZIP — and what the verify-publish model still finds open there. The rest of the API, and the guard every route sits behind, is in api.md.
updated: 2026-12-25
---

# HTTP API — renders, publish and export

Split out of [api.md](./api.md) on 2026-12-22, when Publish's refusal pushed that page past the cap. Its preamble
applies here: the `/api/` prefix, the session guard, the SSE framing and the zod schemas.

## Renders

| Method | Path | Query | Response |
|--------|------|-------|----------|
| GET | `/api/renders` | `postId?` | `RenderSummary[]` — the **latest** render of every post that has one, in one query (or just that post's, with `postId`) · 400 non-integer `postId` |

`RenderSummary` is `{ id, postId, slideCount, optimized, current, createdAt, files, thumb }`,
where `files` lists each slide **still on disk**. The run directory is read
rather than reconstructed from `slideCount`: a pre-2026-08-27 run holds `1.png`
and a cleaned-out run holds nothing, and `/posts` must show what exists, not
what the row claims. `outputDir` is absent by design — it is a server path.
One call gives every row its thumbnail and its export/publish availability.
`thumb` is the run's 220 px `thumb.jpg`, or its first slide for runs made
before thumbnails existed, or null. `current` is false when the post's theme or
markup is not what the render was made from: the card then says "Edited since
the render" and Publish is off.

## Render (SSE)

| Method | Path | Body | SSE events |
|--------|------|------|------------|
| POST | `/api/posts/:id/render` | — | `progress: { done, total }` · `done: { post, render, files }` (`render` without its `outputDir`, since 2026-11-11) · `error: { message }` |

Compiles the post's markup with the strict `compileDocument` path and renders
every slide to JPEG. Post not found, unknown theme, markup that will not
compile, and a slideless document all arrive as an `error` event, not a status
code — the response has already begun. So does a picture whose row or file is
gone: the render looks every one up before the first slide and names up to five
with their slides.

**Renders of one post take turns** (since 2026-12-22,
[brief 46](../briefs/done/46-renders-of-one-post-take-turns.md)). A second one waits, sends nothing while it waits, and
reads the post only once the first has ended, well or not. Two posts still render side by side. The chain is in memory,
in the route's module. A slide gives up after 20 s of loading, 10 s of fonts or Playwright's 30 s screenshot; a browser
that stays connected and stops answering has no limit, and holds that post's renders until a restart.

**A render that ended well removes the post's older ones**, folder and row (since 2026-12-23,
[brief 59](../briefs/done/59-a-new-render-removes-the-older-ones.md)). It happens after `done` was sent and still in the
post's turn, in one step with no `await` (`removeOldRenders`, `core/src/render/old-renders.ts`). A render that fails
removes only its own folder. Three stay:

- the newest;
- the published one, while the post is published: with `optimized = 1`, the first in
  `ORDER BY (created_at <= published_at) DESC, id DESC`. A later publish that was refused also leaves a render with
  `optimized = 1`, but a newer one than `published_at`;
- one that Publish or Export ZIP is using. Both run their work through `whileInUse`, which counts the uses of a render's
  id in memory, so this too assumes one API process.

The folder goes first, then the row. A folder is removed only when the row names it as a render would, directly in the
output folder, when it is a real folder and not a link, and when no row that stays names it too. A folder that a running
render has made stays as well: it has no row yet, and it can have the name of one that was removed by hand. The check is
`removeRenderFolder`. In every other case, and when the disk refuses, both stay, the server's log has a line with the
reason, and the next render of the post tries again. Renders from before this go with the next render of their post. A Posts page that is open can miss a picture until
it is loaded again.

## A deleted draft takes its slides with it

Since 2026-12-25 ([brief 63](../briefs/done/63-a-deleted-draft-takes-its-slides-with-it.md)), `DELETE /api/posts/:id`
removes the folders of a draft's renders, each through the check above. The post's row goes first, so a delete that the
database refuses removes no file. A published post's folders stay.

- **A folder that Publish or Export is using** goes when the last use of it ends. The delete doesn't wait, and the publish
  answers 404 as before.
- **A render that ends after its post was deleted** can't be recorded. It ends with the usual error and removes the folder
  it made.
- **A folder that can't go** stays, and the server's log names it with the reason. No row names it after that, so nothing
  tries again. The same is true when the server stops before a use has ended.
- **Folders that posts left behind before this** stay. Nothing looks for a folder without a row, since it can belong to a
  render that is running.

## Publish

| Method | Path | Response |
|--------|------|----------|
| POST | `/api/posts/:id/publish` | `{ post, render, reencoded }` · 404 no such post, or its output directory is gone · 409 never rendered, or the text changed after the last render |

`render` is `{ id, postId, slideCount, optimized, createdAt }`: its `outputDir`, a
server path, left the reply on 2026-11-11, as `GET /api/renders` never sent it.
Marks the post published and runs the JPEG optimization pass over its latest
render, unless the render's `optimized` flag says it had one. In the UI it is a
deliberate action behind a confirm; it never happens automatically.

**Publish refuses a render of an older text** (since 2026-12-22,
[brief 42](../briefs/done/42-publish-refuses-slides-with-an-older-text.md)). It compares the render's
[`source_hash`](./data.md#renders) with the post twice: before any slide is made smaller, and again in the step that sets
the status, so an edit saved in between is caught too. A refused render keeps its smaller slides and its `optimized` flag.

**A slide is made smaller once** (since 2026-12-22,
[brief 47](../briefs/done/47-a-slide-is-made-smaller-once.md)). Every slide is encoded in memory first. Then, in one step
with no `await`, the render's flag is read again, each slide is written to `<name>.next`, all are renamed over the old
ones, and the flag is set. A second publish that ran meanwhile writes nothing. A slide that can't be read or written
leaves them all as they were. A process killed among the renames, or before the flag, can still leave slides that the
next publish makes smaller again. One killed while writing leaves `.next` files, which the next publish replaces.

## Export

| Method | Path | Response |
|--------|------|----------|
| GET | `/api/posts/:id/export.zip` | `application/zip` — the latest render's JPEGs + slides.json + caption.txt · 404 no such post, never rendered, or the output directory is gone |
