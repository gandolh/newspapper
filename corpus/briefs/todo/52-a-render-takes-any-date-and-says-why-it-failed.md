# Task 52: A render takes any date and says why it failed

**Depends on:** none. Tasks 42 and 46 change `render.ts` too, so not at the same time.

**Builder:** Sonnet: a folder name, and one function that reads events.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by the second, deeper improvements sweep over the estate's repos. The code was read again before
filing. Line numbers are from that day.

## Context

A post renders with any date you give it, and when a render or a search fails you read a sentence.

Write 22/12/2026 in Post details and press Render. It fails, and the corner shows `{"message":"ENOENT: no such file or
directory, mkdir '…/output/22/12/2026-1'"}`. Two faults meet there.

- **The date is used as a folder's name as it is written.** `api/src/features/renders/render.ts:80` hands it to
  `reserveOutputDir` in `core/src/render/output.ts:48-63`, and a slash in it asks for a folder that isn't there.
- **The page shows the raw event.** `sse()` in `ui/src/lib/api.ts:134` turns the server's `{ message }` into text with
  its braces. So every failed render, and every failed search, reads like that. The Reader has its own way around it.
  When the stream just stops, line 147 counts it as success, and the editor says "Rendered."

Both were seen in a browser on 2026-12-22, also with a stream that ended after the first slide.

## Decisions

All settled. None is open.

- **The date stays as written** on the slide, in `slides.json` and in the caption.
- **The folder's name is made from it:** each run of characters that aren't a letter, a digit, `-` or `_` becomes one
  `-`, the ends are trimmed and it stops at 40 characters. With nothing left it is today's date. `22/12/2026` gives
  `22-12-2026-1`.
- **Folders that exist keep their names.** Each render stores its own path.
- **`sse()` rejects with the event's `message`.** A stream that ends without `done` or `error` rejects with "The
  connection ended too early. Try again." Leaving the page still ends it quietly.
- **The server sends its own sentences only.** A failure it doesn't know goes to the log, and the page gets "The
  slides couldn't be made. The server's log says why." The timeout keeps its own sentence.

## Files you OWN

- `core/src/render/output.ts`, `api/src/features/renders/render.ts`, `ui/src/lib/api.ts`, and their tests
- `corpus/wiki/sse.md` and `corpus/wiki/data.md`, a sentence each

## Files you must NOT touch

- `core/src/publish/`, `api/src/plugins/sse.ts`

## What to do

1. Write the tests for `sse()`: an error event, a stream that stops, an aborted one.
2. Write the tests for the name: a slash, dots, `22 decembrie 2026`, only signs, 300 characters.
3. Build both.

## Acceptance

- A post dated 22/12/2026 renders, shows its picture on the card, exports and publishes. The slide still reads
  22/12/2026.
- Every folder a render makes is directly inside the output folder.
- With the server stopped in the middle of a render, the editor and Posts show a sentence, without braces, and never
  "Rendered."
- `npm run check` exits 0. Deploy step: `node cli.ts newspapper all`, the owner's.
