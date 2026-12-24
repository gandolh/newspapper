---
title: A deleted post leaves its renders on disk
created: 2026-12-23
status: promoted
---

# A deleted post leaves its renders on disk

Promoted on 2026-12-24 to [task 63](../briefs/todo/63-a-deleted-draft-takes-its-slides-with-it.md) and [task
64](../briefs/todo/64-the-guide-says-which-renders-stay.md).

The folders that deleted posts left behind before this stay where they are, and a published post's delete does what it
did: the owner's rule of 2026-12-24 for these briefs is that stored data stays as it is.

Seen by the builder of [brief 59](../briefs/done/59-a-new-render-removes-the-older-ones.md) on 2026-12-23 and read again
that day. Nothing was run. Line numbers are from that day.

- **What happens.** `DELETE /api/posts/:id` (`api/src/features/posts/routes.ts:141-150`) calls `removePost`
  (`core/src/storage/posts.ts:206-211`), which deletes the post's row. Its `renders` rows go with it. The folders those
  rows named stay in the output folder, and nothing names them any more, so brief 59's removal never finds them: it
  works from the rows.
- **What a brief has to settle.**
  - The folders go with the post, through the same check brief 59 uses (`core/src/render/old-renders.ts`): only a real
    folder that lies directly in the output folder, and never one that another post's row still names.
  - What happens when the post is being rendered, published or exported at that moment. The render has its turn per
    post and the other two count a render as in use; a delete has neither today.
  - What a published post's delete does to the slides that were published, and whether the delete should refuse or
    ask first.
  - The folders that deleted posts left behind before this. No row names them, and a render that is running has a
    folder before it has a row, so "no row" alone is not a reason to delete. This part may need the owner's word.
- **A line for the same brief.** `docs/making-a-post.md` (step 4, "Render it") doesn't say that a new render removes
  the older ones.
