---
title: A render that can't be written leaves its folder
created: 2026-12-25
status: promoted
---

# A render that can't be written leaves its folder

Promoted on 2026-12-27 to [task 66](../briefs/todo/66-a-render-that-cannot-be-written-leaves-no-folder.md).

`renderSlides` (`core/src/render/index.ts:75`) makes its folder first. When a slide can't be made, it removes the folder
again. When the files can't be written (`writeRun`, line 101, for example on a full disk), it doesn't: the folder stays
with some of the slides in it, and no row of `renders` names it. So neither the next render nor deleting the draft
finds it, and on a full disk the leftover takes space that is missing.

The caller already knows the folder (`onFolder`), and `removeFolderOfDeletedPost` in
`api/src/features/renders/render.ts` handles the same moment for a post that is gone. The small repair is to widen the
`try` in `renderSlides` to `writeRun`. The thumbnail has its own `try` and stays outside.

A test: `writeRun` made to fail once, then no folder is left and the error reaches the caller. Folders that earlier
failures left are not looked for.

Read in the code by the builder of [brief 63](../briefs/done/63-a-deleted-draft-takes-its-slides-with-it.md), not run.
