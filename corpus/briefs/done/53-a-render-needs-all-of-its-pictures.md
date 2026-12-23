# Task 53: A render needs all of its pictures

**Depends on:** none. Tasks 42 and 46 change `render.ts` too, so not at the same time.

**Builder:** Sonnet: one rule in the linter and one look before a render.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by the second, deeper improvements sweep over the estate's repos. The code was read again before
filing. Line numbers are from that day.

## Context

When a picture on a slide isn't uploaded here, the render stops and names it. It doesn't hand you a slide with a grey
box.

It happens with a `.wzd` file written on another computer, whose pictures aren't on this one, and with a web address
typed as the picture's `src`. The address is the worse case: the editor's preview loads it from the web and shows the
picture, the bar says "Compiles", and the JPEG has an empty box. In both cases Render says "Rendered" and Publish
takes it.

`resolveBackgroundImage` in `core/src/render/resolve-images.ts:15` drops a picture it doesn't know and says nothing.
`imageUrl` in `core/src/wizard/components/content.ts` lets the preview draw any address. Seen on 2026-12-22 with a
made-up name and with an address.

## Decisions

All settled. None is open.

- **The linter refuses a `src` that can't be an upload's name,** as `invalid-prop-value`: "This isn't an uploaded
  picture. Choose one from the inspector." It uses the same pattern as the upload store. The pattern moves to a file
  that the browser can load too.
- **The preview draws only uploads.** Anything else shows the empty box it will be.
- **The render route looks each picture up before the first slide,** the row and the file. With one missing it ends
  with an error: "Slide 3 uses a picture that isn't here: poza-0123abcd. Choose it again, then render."
- **All missing pictures are named at once,** up to five, so it takes one round to fix them.
- **`Import .wzd` still takes the file.** The person fixes it in the editor.

## Files you OWN

- `core/src/wizard/lint.ts`, `core/src/wizard/components/content.ts`, `core/src/uploads/store.ts` and one new file for
  the pattern, and their tests
- `api/src/features/renders/render.ts` and `render.test.ts`
- `corpus/wiki/markup.md`, one sentence

## Files you must NOT touch

- `core/src/render/resolve-images.ts`: its rule to drop what it doesn't know stays as the second guard

## What to do

1. Test the linter with a web address, a path, a name with capitals, a good name, and a good name with `/uploads/` in
   front or `.jpg` behind. The last two work today and must go on working.
2. Test the route with a post of three slides whose third picture was deleted.
3. Build both.

## Acceptance

- The route's error names the slide and the picture, and no output folder is made.
- A web address shows an error in the source pane, an empty box in the preview, and Render is off.
- A post with uploaded pictures renders the same as before.
- `npm run check` exits 0. Deploy step: `node cli.ts newspapper all`, the owner's.

## Outcome (2026-12-23)

Built in the commit that ends in `(brief 53)`.

- **The pattern** and `parseUploadRef` are in `core/src/uploads/ref.ts`, which the browser loads; `store.ts` no longer
  has them.
- **The preview** still puts its base in front of a name as written, so `x.jpg` stays `x.jpg`; a written `/uploads/`
  no longer skips the app's base.
- **A web address** is refused by the linter, so a render of it answers with the linter's sentence behind "Could not
  compile this post". The per-picture sentence is for a name that looks like an upload and isn't here.
- **More than five** missing pictures: five are named, then "And N more."
- **The sample `.wzd`** that names `downing-street.jpg` compiles as before and would be refused by a render, as any
  picture that isn't uploaded.
- **The checked model** is as it was: a render that stops here adds no row, which the model leaves out.
- **Seen on a throwaway server**, before and after. Before: a post whose third picture was deleted, and one with a web
  address, said "Rendered" and had an empty box in the JPEG. After: the first names slide 3 and the picture, the
  second shows the error in the source pane with Render off, and a post with its picture renders the same.
