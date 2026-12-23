# Task 60: an old tab doesn't replace a newer text

The drawing for task 60, approved by the owner on 2026-12-23 as drawn. This folder is the record of what was approved.
Nobody edits it later.

The pictures are captures of the editor built from a copy of the repo, with the test data of the app's own
screenshots, at 1280 x 800 and 390 x 844, light. The line is a short patch in the copy. Nothing behind its buttons was
built for the drawing.

| File | What it shows |
| --- | --- |
| `today-1280.webp` | The editor at 1280 px as it was: the bar, and under it the source, the preview and the inspector |
| `proposed-1280.webp` | The editor as approved: the line under the bar, and the save status "Not saved, waiting for you" |
| `today-390.webp` | The editor on a phone as it was |
| `proposed-390.webp` | The line on a phone as approved, between the buttons and the pane tabs: the sentence on one row, the two buttons side by side under it |

## What the owner decided

- The words, as drawn. The sentence: "This post was changed somewhere else." The buttons: "Load the newer text" and
  "Keep mine".
- "Load the newer text" is the filled button, because it can be undone: a toast offers "Undo", which brings your text
  back. "Keep mine" replaces the other text for good and is the outlined one.
- While the line asks, the save status says "Not saved, waiting for you", in the red of "Save failed".

## What the drawing does not show

Dark: the line uses the same colour names as the bar. The toast after "Load the newer text". The dialog on leaving
while the line asks.

## What looks as it does today

The bar, the panes and the tabs. The line has the outline and the warning sign the app uses for a problem, and the
app's own small buttons. It takes 58 px at 1280 px and 106 px on a phone, and only while it asks. One window alone
never sees it.
