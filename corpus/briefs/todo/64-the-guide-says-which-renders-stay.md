# Task 64: The guide says which renders stay

**Depends on:** 63, so that the sentence about deleting is true.

**Builder:** Sonnet: two sentences in the guide.

**Before you start:** run `brief-board guide`.

Filed 2026-12-24 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

The guide for making a post says where a render puts its slides and not that they can go. A new render removes the
older ones of
the same post, so somebody who works from the output folder can miss slides that were there yesterday.

`docs/making-a-post.md:56-58`, step 4 "Render it", names the folder and its files and stops there. The rule has been
in the code
since brief 59 (`core/src/render/old-renders.ts:35`), and `corpus/wiki/api-renders.md` has it in full.

## Decisions

All settled. None is open.

- **Step 4 says it in two sentences:** a new render removes the older ones of that post, except the published one; and
  to keep a
  set of slides, use Export ZIP.
- **Step 5 says what a delete leaves:** a draft's slides go with it, a published post's stay in the output folder.
- **Only the guide.** The app's own words don't change.

## Files you OWN

- `docs/making-a-post.md`

## Files you must NOT touch

- `ui/`, `core/`, `api/`

## What to do

1. Write the sentences beside the text they belong to.
2. Build the docs site and read the page.

## Acceptance

- The built page of the guide shows both, and the builder has read it in a browser.
- What the sentences say matches a try on a throwaway server: render a post three times and look at the output folder.
- `npm run check` exits 0.
