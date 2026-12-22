# Task 44: A post that was written once exists once

**Depends on:** none.

**Builder:** Opus: a schema step, and the server has to know a request it has seen.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by task 37. The path was found by TLC in `verify-publish` and replayed on the real editor.

## Context

The first save of a new post reaches the server, and the answer gets lost: the Wi-Fi drops, or the server restarts.
The editor says "Save failed" and still has no post id, so the next edit makes a second post. Posts then shows two. One
stopped at the first save, and it is easy to open the wrong one later and write on in it.

`saveQueue.ts` sends a POST for as long as `id` is null, and `createPost` in `core/src/storage/posts.ts` adds a row for
each one.

The path: type, the POST is stored, its answer is lost, type again.

## Decisions

All settled. None is open.

- **The page names the post before it sends it.** An editor that opens on a new post makes one `crypto.randomUUID()`
  and sends it as `key` with every POST until one is answered. Satchel does the same with its messages.
- **The server knows the key.** `posts` gets a `client_key`, empty for older posts and unique otherwise. `createPost`
  looks for it and writes in one transaction.
- **A repeat stores its text.** It updates the post that is there and answers with it. Answering with the old post
  alone would make the editor say "Saved" for a text that nobody stored (`Saving.key-finds.cfg`).
- **`key` is optional,** so Import .wzd stays as it is. An import whose answer is lost can still be done twice by hand.

## Files you OWN

- `core/src/storage/posts.ts` and `db.ts`, `api/src/features/posts/routes.ts` and `schemas.ts`,
  `ui/src/components/editor/saveQueue.ts` and `EditorIsland.tsx`, and their tests
- `ui/src/components/editor/saveQueue.replay.test.ts`, `.claude/skills/verify-publish/`

## Files you must NOT touch

- `ui/src/components/posts/importWzd.ts`

## What to do

1. Remove `.fails` from "the post that was written once exists once" and see it fail. Its server already knows `key`.
2. Build it. Test the same key twice with two texts in `core/src/storage/posts.test.ts`.
3. Follow "When a finding is fixed" in the skill, with `FirstSave = "stores it"`.
4. Update the wiki's `api.md`, `data.md` and `migrations.md`.

## Acceptance

- The replay passes without `.fails`.
- The same key sent twice leaves one post, with the second text.
- `node vendor/house-style/bin/check-models.mjs run` is clean, and `npm run check` exits 0.
- Deploy step, the owner's: `node cli.ts newspapper all`.

## Outcome, 2026-12-22

Built in the commit ending in "(brief 44)". `createSaveQueue` makes one `crypto.randomUUID()` and hands it to `create`
until a save is answered; the editor sends it as `key`. `posts` has a `client_key` with a unique index (schema 8), and
`createPost(db, input, clientKey?)` looks for it and writes in one transaction. A repeat goes through `updatePost`, so
its title, description, keywords and theme are the repeat's too. `POST /api/posts` answers 201 both times, and 400 for a
key that is no UUID.

- The index is not in `SCHEMA_CURRENT`: the step to version 6 runs that text on a `posts` table without the column.
- The key of a deleted post makes a new post.
- `crypto.randomUUID()` exists only on https and on localhost. The editor doesn't open from a plain http address of
  another machine.

The replay failed without the fix and passes with it. In `verify-publish`, `FirstSave` is "stores it" in the three
`today` configs, and `Saving.without-key.cfg` keeps the broken path. The renders, publish and export routes moved out of
`api.md` into [api-renders.md](../../wiki/api-renders.md), since the page went over its cap.

Checks: in `npm run check`, typecheck, lint, format:check and check:conventions pass. The test step ends with 1196
passed and `ui/src/components/base-urls.test.ts` over its 5-second limit, on a machine with ten builders; that file
passes on its own.
