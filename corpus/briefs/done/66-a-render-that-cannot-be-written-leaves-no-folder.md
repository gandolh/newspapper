# Task 66: A render that can't be written leaves no folder

**Depends on:** none.

**Builder:** Sonnet: one wider `try`, one function that waits for all its writes, and their tests.

**Before you start:** run `brief-board guide`.

Filed 2026-12-27 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

When a post's slides are made but can't be written, for example on a full disk, the folder stays with some of the
slides in it. No row in the database names it, so neither the next render nor deleting the draft finds it, and it
takes space where space is missing.

`renderSlides` (`core/src/render/index.ts:75-114`) makes its folder first. Its `try` covers the making of the slides
and removes the folder on an error (lines 81-90). The writing comes after it (`writeRun`, line 101) and isn't covered.

`writeRun` (`core/src/render/output.ts:90-94`) starts all writes at once and gives up at the first one that fails,
while the others still run. A folder that is removed at that moment can get a new file in it, and then the removal
itself fails. Read in the code, not run.

## Decisions

All settled. None is open.

- **The `try` reaches to the end of `writeRun`.** The thumbnail has a `try` of its own and stays outside: a render
  without one is good.
- **`writeRun` waits until every write has ended, and then throws the first error.** So nothing writes into the folder
  while it is removed.
- **The caller gets the error of the writing, always.** A folder that can't be removed doesn't hide it: that second
  error is left out.
- **The person sees what they see today,** "The slides couldn't be made. The server's log says why.", and the log has
  the real reason.
- **Stored data stays as it is:** only the folder that this render made itself a moment ago is removed. Folders that
  earlier failures left are not looked for, and no row or other folder is touched.
- **The checked model `verify-publish` isn't concerned:** neither file is one it covers.

## Files you OWN

- `core/src/render/index.ts`, `core/src/render/output.ts`, `core/src/render/render.test.ts`
- `corpus/wiki/data.md` ("Output directory", one sentence)

## Files you must NOT touch

- `api/src/features/renders/render.ts`, `core/src/render/old-renders.ts`
- The repo's own data, uploads and output folders. Every test uses a temporary place.

## What to do

1. The test first, with the real browser as its neighbours in the file have: in `onProgress`, after the last slide, it
   makes a folder called "slides.json" inside the render's folder, so that this file can't be written. See the folder
   stay on today's code.
2. The wider `try`, and `writeRun` that waits.
3. A test of `writeRun` alone, with one file that fails at once and a large one that takes longer: when it throws, the
   large one is whole.

## Acceptance

- After the failed render the temporary output folder is empty, and the error that reached the caller is the one of
  "slides.json".
- With a finished render of the same day beside it, that one's files are byte for byte as before.
- One run on a disk that is really full, a small `tmpfs` given as the output folder: no folder is left, and the error
  says that there is no space. If the machine doesn't allow such a mount, say so.
- Every test that `core/src/render/render.test.ts` and `api/src/features/renders/render.replay.test.ts` have today
  passes unchanged.
- `npm run check` exits 0.

## Outcome (2026-12-28)

Built in the commit that ends in `(brief 66)`.

- **As decided.** The `try` in `renderSlides` reaches to the end of `writeRun`, and `writeRun` waits for every write and
  then throws the error of the one that failed first. When the folder can't be removed either, the caller still gets the
  error of the writing.
- **On a full disk**, a `tmpfs` of 400 KB as the output folder with a finished render in it: four slides were made, the
  error was `ENOSPC: no space left on device, write`, and the new folder was gone. The disk had as much free space as
  before, the finished render had the same checksums, and the next small render was written.
- **The tests**, six more in `core/src/render/render.test.ts`: a file that can't be written, the same beside a finished
  render, a folder that can't be removed, a thumbnail that can't be written (the render is good without it), a slide that
  can't be made, and `writeRun` alone with a large file still on its way. The removal after a slide that can't be made
  was there before and had no test.
- The older tests of `render.test.ts` and `render.replay.test.ts` pass unchanged.
- Deploy step: `node cli.ts newspapper server`.
