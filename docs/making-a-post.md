# Making a post

One post from an empty editor to a ZIP of slides. This is the walkthrough that used to sit in the main README. The full language reference is the [`.wzd` markup page](../corpus/wiki/markup.md).

## 1. Write it

You land on the editor (`/`) with a starter document already loaded. The left pane is the `.wzd` source. The middle holds every slide of the post side by side on a live 1080×1080 stage, labelled 1/3, 2/3, with an Add slide tile at the end. The right holds the selection's fields. Click the title in the bar above to rename the post, and open Post details for the description, keywords, date, caption and hashtags. On a phone the three panes become Source, Preview and Inspector tabs.

A document has two top-level elements, and casing carries the meaning. Lowercase tags are metadata; capitalised tags draw.

```wzd
<head>
  <title>Three Things About the Budget</title>
  <description>What actually changed, minus the spin.</description>
  <keywords>budget, economy, tax</keywords>
  <date>2026-08-31</date>
  <caption>The budget dropped. Here's what actually moved.</caption>
  <hashtags>#news #budget #economy</hashtags>
</head>

<body>
  <Slide>
    <Kicker>Economy</Kicker>
    <Heading size="xl">Three things about the budget</Heading>
  </Slide>

  <Slide>
    <Heading>What changed</Heading>
    <List>
      <Item>Fuel duty frozen, again</Item>
      <Item>Income tax thresholds held flat</Item>
    </List>
    <PageCounter />
  </Slide>
</body>
```

Each `<Slide>` is one image. Type it, or double-click a slide (or pick Edit layout in its menu) to open the layout editor, where you drag components from the palette onto the slide; the palette writes through the formatter, so the source reads as if a person typed it. Click anything on the stage to select it and change its props, or click a slide's label to select it. Each slide has a menu to move it left or right, add one after it or delete it. Props choose from named scales (`size`, `align`, `emphasis`) and there is no raw CSS field, on purpose, so a post stays inside its theme. The linter flags an unknown component, a bad prop value or a missing title as you type. Saving is automatic, also when you leave the editor or sign out; if that save fails, the app asks before it lets you go.

To start from a file instead, press Import .wzd on the Posts page and pick one or more `.wzd` documents. Each becomes a new post in the default theme, with its source formatted; one file opens in the editor, several stay on Posts. A file over 256 KB, a file that is not UTF-8 text and a file with no `<body>` are refused with the reason. A file that has lint findings is still imported, and the editor lists them.

To start from a draft by Claude, run `npm run generate -- "<what the post is about>"` from the repo on a machine where Claude Code is installed and signed in. Add `--from notes.txt` to have it write from a saved article or your notes, and `--slides 4` to set the length. It asks Claude for a `.wzd` document through your subscription, checks it with the same linter, and writes it to `drafts/`. Import that file as above. The wording and the facts are Claude's until you have read every slide, so check them before you render.

![Selecting the heading in the source pane and typing "Trams run all night": slide 1 on the stage redraws word by word and the Selection panel shows the heading's fields, then slides 2 and 3 are picked by their labels and their markup is marked in the source](images/editing.gif)

## 2. Add pictures, if you want any

Upload an image from the editor. Newspapper keeps the original, stores a normalised copy, and refers to it by a short name made from the file name, such as `harbour-at-dawn-9f3a1c2b`. That name goes in an `<Image>`'s `src` prop.

## 3. Find something to write about, if you need it

The Reader (`/reader`) follows your RSS feeds and keeps what they publish. Its Search view scans the feeds by keyword, Library holds what you saved with a note, and Sources is where you add feeds, ping them to check they answer, and sort them into categories. `/articles` redirects there. Whether production has the Reader yet is not recorded; see [status](../corpus/wiki/status.md).

![The Reader with five made-up feeds grouped by category on the left, the unread items in the middle, and an item about Sample City's night tram timetable open on the right](images/reader.webp)

## 4. Render it

Press Render in the editor, or on the post's card at `/posts`. Headless Chromium screenshots each slide at 1080×1080 into `output/YYYY-MM-DD-N/`, next to `slides.json` and `caption.txt` (your `<caption>` plus `<hashtags>`). A new render removes the older ones of that post, except the published one. To keep a set of slides, use Export ZIP.

![The four rendered slides of a made-up post about Sample City's night trams, one after another](images/slides.gif)

## 5. Publish and export

Publish marks the post published and runs a JPEG optimisation pass over the render. If you change the text after rendering, the card says "Edited since the render" and Publish stays off until you render again. The pass runs once only, so the images cannot degrade from repeated re-encoding. Export ZIP downloads the whole run, ready to upload. Deleting a draft removes its slides too; a published post's slides stay in the output folder.

Pick a theme per post in the editor, or set the default in `/settings`. Three ship, `warm-industrial-1`, `-2` and `-3`: one design in three primary colours.

![Posts page with three made-up posts as cards, each with a thumbnail of its latest render, its keywords and Open, Render, Export ZIP, Publish and Delete buttons; the middle card is published, with a red Published stamp and Unpublish in place of Publish](images/posts.webp)
