---
title: Unslop the UI
created: 2026-12-01
status: done
---

# Unslop the UI

**Built 2026-12-11**; promoted and finished in to [brief 26](../briefs/done/26-unslop-the-rest-of-the-ui.md): all remaining rows, with the owner's "go with recommended" of 2026-12-09 on the five open calls.

Every Change finding from [the AI-tells page](../wiki/ai-tells.md), waiting for the owner's go on that page. On
2026-12-02 the owner's ask to make the editor "less narative" gave the go for the editor's rows: the markup's 13
messages and one look row were built in [brief 18](../briefs/done/18-the-editor-says-less.md) and left this page. The other rows still wait, and no other brief is filed from this todo.
The owner calls (apostrophes and quotes, source or feed, two failure phrasings, the toast, the empty state) stay on the
page. Strings are copied from the source as of 2026-12-01. In a table cell, a string with
backticks is shown in the source's own escaping.

## The words: 17 Change rows

Pattern numbers are the unslop skill's. Every proposal keeps the facts, numbers and names of today's text.

### Page titles, the publish dialog, blank cells

| File and line | Today | Proposed | Pattern |
|---|---|---|---|
| `ui/src/layouts/App.tsx:16` | ``document.title = `${title} — newspapper` `` | ``document.title = `${title} · newspapper` `` | 13 |
| `ui/src/pages/Login.tsx:6` | `"Sign in — newspapper"` | `"Sign in · newspapper"` | 13 |
| `ui/src/components/posts/PostsIsland.tsx:426` | `` `“${confirmPublish.title}” will be marked published and its slides re-encoded at publish quality. This is not automatic and it does not post anywhere — it is the record that you are done.` `` | `` `Publishing marks “${confirmPublish.title}” as published and re-encodes its slides at publish quality. It is never automatic and posts nothing anywhere. It only records that you are done.` `` | 13, 29 |
| `ui/src/components/settings/SettingsIsland.tsx:95` | `?? "—"` (the hex of the theme's primary colour, blank when none) | `?? "none"` | 13 |
| `ui/src/components/reader/views/SourcesPanel.tsx:83` | `<span className="text-[12px] text-graphite-soft">—</span>` (health cell of a feed never fetched) | the same span reading `not fetched yet` | 13 |
| `ui/src/components/reader/views/SourcesPanel.tsx:429` | `<span className="text-[12px] text-graphite-soft">—</span>` (category cell with no category) | the same span reading `Uncategorized`, the name `ui/src/components/reader/Rail.tsx:135` and the field hint at line 228 use | 13, 11 |

### Messages and tooltips

| File and line | Today | Proposed | Pattern |
|---|---|---|---|
| `ui/src/components/auth/messages.ts:59` | `"Something went wrong. Try again."` (the fallback for any unknown code) | `"That did not work and the server gave no reason. Try again."` | 25, 27 |
| `ui/src/components/auth/messages.ts:57` | `"Confirm with Ward first: it is more than ten minutes since you signed in with it."` | `"Confirm with Ward first. It is more than ten minutes since you signed in with it."` | 14 |
| `ui/src/components/ErrorBoundary.tsx:32` | `` `Something in it could not be shown: ${error.message}. Your saved posts are untouched.` `` | `` `${error.message}. Your saved posts are untouched.` `` (the title above it already says "This page hit an error") | 29, 14 |
| `ui/src/components/ApiHealthDot.tsx:30` | `"API offline" : "API online"` (the tooltip) beside the visible `"API down" : "API up"` on line 31 | `"API down" : "API up"` in both | 11 |
| `ui/src/components/reader/views/SourcesPanel.tsx:105` | `copied!` | `copied` | exclamation mark |
| `ui/src/components/reader/views/SourcesPanel.tsx:100` | `` `Click to copy: ${url}` `` | `` `Copy ${url}` `` | 14 |
| `ui/src/components/reader/views/SourcesPanel.tsx:66` and `core/src/storage/sources.ts:191` | `error ?? "Unknown error"` and `|| "Unknown error"` (the stored text shown in the Reader when a feed fails with no message) | `"No error text came back"` in both | 25, 27 |
| `ui/src/components/reader/Rail.tsx:155` | `"Disabled: not refreshed"` | `"Disabled, not refreshed"` | 14 |
| `ui/src/components/reader/views/LibraryPanel.tsx:209` | `` `Remove "${deleteTarget?.title}" from the library? This can't be undone.` `` (the dialog title says "Delete article?" and its button "Delete") | `` `Delete "${deleteTarget?.title}" from the library? This can't be undone.` `` | 11 |
| `ui/src/components/reader/views/SourcesPanel.tsx:486` | `` `Remove "${deleteTarget?.name}"? This won't affect already-scraped articles.` `` (the dialog says "Delete source?"; the glossary calls a kept item an article, not "scraped") | `` `Delete "${deleteTarget?.name}"? This won't affect articles you already saved.` `` | 11 |
| `api/src/features/uploads/routes.ts:111` and `core/src/uploads/index.ts:144` | `` `That file is larger than the ${MAX_UPLOAD_BYTES} byte (10 MB) limit.` `` and `` `That file is ${data.length} bytes; the limit is ${MAX_UPLOAD_BYTES} (10 MB).` `` (one refusal, two wordings; the picker shows whichever the server sends) | `` `That file is over the limit of ${MAX_UPLOAD_BYTES} bytes (10 MB).` `` and `` `That file is ${data.length} bytes, over the limit of ${MAX_UPLOAD_BYTES} bytes (10 MB).` `` | 11 |

## The look: 6 Change rows

All six sit in screens the approved board did not draw (Login, Settings, the image picker, the Sources view). The detector found none of the side stripes: its six hits are all `overused-font` (see the
page). Rule names are the detector's rule family or impeccable's slop-test point.

| File and line | Today | Fix | Rule |
|---|---|---|---|
| `ui/src/components/auth/LoginIsland.tsx:42,48,56` | Three notes and errors with `border-l-2 ... pl-snug` (a 2 px coloured left stripe) | Drop the stripe and its padding. Keep the `grease` or `graphite-soft` ink and the `role="alert"`; lead an error with the app's `Finding` mark (alert icon) | Side stripe on a message (side-tab family) |
| `ui/src/components/editor/ImagePicker.tsx:88` | The upload error is a `border-l-2 border-grease pl-snug` block | Same fix: no stripe, `grease` text, the alert-icon mark | Side stripe on a message |
| `ui/src/components/settings/settingsLooks.ts:8,9` | `problem` and `note` classes both start `mb-snug border-l-2 ... pl-snug` (used by the Settings and Account cards) | Same fix, in the two class strings | Side stripe on a message |
| `ui/src/components/reader/views/SourcesPanel.tsx:67` | `error{error ? " ⓘ" : ""}`: a typed circled-i glyph as the "hover for the reason" icon | Use the app's `Icon name="info"` (already in `ui/src/components/ui/Icon.tsx:30`) | Glyph used as an icon |
| `ui/src/components/reader/views/SourcesPanel.tsx:386` | `+ Add source`: a typed plus sign in the label, where `ui/src/components/posts/PostsIsland.tsx:203` uses `<Icon name="plus" />` for New post | `<Icon name="plus" />` then `Add source` | One control styled two ways |
| `ui/src/components/reader/views/SourcesPanel.tsx:99` | `[font-family:monospace] text-[12px]` on the feed address: a generic monospace and a raw pixel size (also `text-[14px]` at lines 402 and 422) | The `font-galley` and `text-label` tokens the other screens use | Off-token type, mismatched control |
