# Task 65: The raw HTML parser moves to 9.2.2

**Depends on:** none.

**Builder:** Sonnet: one lockfile change and two builds.

**Before you start:** run `brief-board guide`.

Filed 2026-12-24 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

The docs site can drop text without a word. `package.json` forces `parse5` 8 for every package, and `hast-util-raw`
is locked at 9.1.0, which was written for `parse5` 7. With that pair a raw HTML block in a Markdown file that ends in
text loses the text. Version 9.2.2 asks for `parse5` 8 itself and reads the same input right.

No tracked Markdown file here has such a block today, so nothing is wrong on the site. It would show the first time
someone writes one.

## Decisions

All settled. None is open.

- **`npm update hast-util-raw`,** nothing else: no other package moves, and no override is added or removed.
- **Search the corpus for `hast-util-raw` and `parse5` first.** If a decision there pins either one, stop and say so.

## Files you OWN

- `package-lock.json`

## Files you must NOT touch

- `package.json`, unless the update can't be made without it; then stop and say why.

## What to do

1. Read what the corpus says about the two packages.
2. `npm update hast-util-raw`. The lockfile's diff names `hast-util-raw` and nothing that isn't pulled in by it.
3. Build the docs site before and after from a clean cache and compare the built pages: they read the same.

## Acceptance

- `npm ls hast-util-raw` shows 9.2.2 and exits 0.
- A scratch Markdown file with `<div>y` built through the site's own pipeline keeps the `y`. The file isn't committed.
- The built pages are the same before and after, apart from hashed file names.
- `npm run check` exits 0.

## Outcome (2026-12-25)

Built in the commit that ends in `(brief 65)`.

- `npm update hast-util-raw` moved that one package, 9.1.0 to 9.2.2, and nothing else in the lockfile. The corpus pins
  neither package: `parse5` 8 is a root override for an advisory (`log.md`, 2026-12-22), and stays.
- **The fault, before and after**, in a scratch copy of the site: `<div>y` came out as an empty `<div>` with 9.1.0, at the
  end of a file and in the middle of one, and as `<div>y` with 9.2.2.
- **The pages read the same, but aren't byte for byte the same.** 20 of the 43 lost a run of empty lines that 9.1.0 left
  in front of their tables. With runs of newlines counted as one, all 43 are equal, code blocks included, and the 39 pages
  of the wiki are the same to the pixel in a browser. Nothing needs a deploy.
