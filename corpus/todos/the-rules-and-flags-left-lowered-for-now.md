---
title: The rules and flags left lowered for now
created: 2026-12-01
status: promoted
tags: [house-style]
---

# The rules and flags left lowered for now

**Promoted on 2026-12-12 to [brief 28](../briefs/todo/28-indexed-reads-are-checked-in-core.md), [brief 29](../briefs/todo/29-indexed-reads-are-checked-in-the-api-and-the-cli.md), [brief 30](../briefs/todo/30-indexed-reads-are-checked-in-the-ui-and-the-flag-moves-to-the-base.md).**

Until 2026-12-01 each of these sat in its config as a dated comment. The no-comments pass (house style rule 24) took
the comments out, and a lowered rule or a flag left off now keeps its "what turns it back" here. Close an item when the
config is back to the house default; the todo closes with the last one.

- **`eslint.config.js`.** Off since 2026-11-11, until the repo turns on noUncheckedIndexedAccess: without it the rule flags the non-null assertions that indexed reads need.
