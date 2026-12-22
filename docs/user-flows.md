# User flows

The three flows Newspapper exists for, in the words on the screen. They were read from the code at `48a8c0d` (2026-12-22)
and drawn with `/statechart`: TLC walked every order of steps in each. What happens when two of these steps overlap is in
the [verify-publish skill](../.claude/skills/verify-publish/SKILL.md). To make a post yourself, see
[Making a post](making-a-post.md).

## Write a post, render it, publish it, export the slides

```mermaid
stateDiagram-v2
  s0: New post
  s1: Unsaved
  s2: Save failed
  s3: Saved, not rendered
  s4: Rendering
  s5: Rendered
  s6: Rendered, but edited since
  s7: Published
  s8: Published with the old text
  s9: ZIP with the slides
  s10: ZIP with the old text
  [*] --> s0
  s0 --> s1: you type
  s1 --> s2: the save fails
  s1 --> s3: it saves by itself
  s2 --> s1: you type
  s2 --> s3: you press Save
  s3 --> s1: you type
  s3 --> s4: you press Render
  s4 --> s3: the render fails
  s4 --> s5: every slide is done, the text is the same
  s4 --> s6: you typed while it rendered or the render fails
  s5 --> s6: you type, and it saves
  s5 --> s7: you press Publish on Posts and confirm
  s6 --> s4: you press Render
  s6 --> s8: you press Publish on Posts and confirm
  s7 --> s9: you press Export ZIP
  s8 --> s10: you press Export ZIP
  classDef breaks fill:#ffecee,stroke:#e72e3b,stroke-width:2.5px,color:#cd2834
  class s8 breaks
  class s10 breaks
```

The two red states are a mistake in the app. The card on Posts shows the number of slides and a date, and doesn't say
that the text was edited since, so the old text can go out.
[Task 42](../corpus/briefs/todo/42-publish-refuses-slides-with-an-older-text.md) closes that path.

Left out: Unpublish and editing a published post, a save that fails after the first render, a save refused because you
were signed out ([task 43](../corpus/briefs/todo/43-a-save-refused-by-a-closed-session-keeps-the-text.md)), exporting
before publishing, and leaving the editor with something unsaved. Export ZIP only downloads the slides. You post them
yourself.

## From an article in the Reader to a post

```mermaid
stateDiagram-v2
  s0: An item in the list
  s1: Loading the item
  s2: This item did not load
  s3: Item open
  s4: Item open, marked Saved
  s5: Link or quote copied
  s6: Note form, with Save to library
  s7: Note form, with Save note
  s8: Your text in the editor, a new post
  [*] --> s0
  s0 --> s1: you open it
  s1 --> s2: the item fails to load
  s1 --> s3: it loads [not saved yet]
  s1 --> s4: it loads [saved before]
  s2 --> s1: you press Try again
  s3 --> s5: you copy the title and link, or a quote
  s3 --> s6: you press Save to library
  s4 --> s6: you press Edit note [deleted from the Library]
  s4 --> s5: you copy the title and link, or a quote
  s4 --> s7: you press Edit note
  s5 --> s8: you paste it into a slide and write
  s6 --> s3: you press Cancel
  s6 --> s4: you save it, with or without a note
  s7 --> s4: you press Cancel or you press Save note
```

No button turns an article into a post. You carry the link or a passage over, and write the post yourself. An article
that you saved before is marked Saved in the list and when it is open. Newspapper doesn't note which articles you have
already written about.

Left out: Search, which saves in one step and with no note, and writing from the Library, where you open the original in a
new tab. Also the read and unread marks, feeds that fail, and a browser that refuses the clipboard, which leaves you
where you were with a message.

## Bring in a .wzd file

```mermaid
stateDiagram-v2
  s0: Posts
  s1: Reading the files
  s2: Editor, Compiles
  s3: Could not be saved
  s4: Refused, and a message says why
  s5: Posts, with the good files in the list
  s6: Editor, with the errors listed and Render off
  s7: Rendering
  s8: Could not compile this post
  [*] --> s0
  s0 --> s1: you press Import .wzd and pick files
  s1 --> s2: one file, no mistake
  s1 --> s3: one file, and the server does not answer
  s1 --> s4: one file, over 256 KB, not UTF-8 or with no body
  s1 --> s5: several files, and a message for each one refused
  s1 --> s6: one file, with a mistake in it
  s2 --> s7: you press Render
  s3 --> s1: you pick a file again
  s4 --> s1: you pick a file again
  s5 --> s2: you open one with no mistake
  s6 --> s2: you fix the mistake
  s5 --> s6: you open one with a mistake
  s5 --> s8: you press Render on one with a mistake
  s8 --> s6: you open it
```

A file with a mistake is imported all the same, because the editor is where you can see and fix it: the bar counts the
errors, the source pane lists them, and Render stays off. On Posts nothing marks such a post until you render it.

Left out: a file whose import was stored but whose answer got lost. It says "could not be saved", and picking it again
makes a second post.
