----------------------------- MODULE Publishing -----------------------------
(***************************************************************************)
(* One post that is saved, rendered and published at the same time: from   *)
(* the editor and the Posts page, in one tab or in two. The API is one     *)
(* process, so only an await lets another request in.                      *)
(***************************************************************************)
EXTENDS Naturals, Sequences, FiniteSets

CONSTANTS
  MaxTexts,   \* the texts the post has over time: 1, 2, ... A higher number is a newer save
  Renders,    \* the renders someone starts
  Publishes,  \* the times someone presses Publish
  Slides,     \* slides in a render
  Order,      \* how the renders of one post run:
              \*   "side by side"  each starts at once
              \*   "in turn"       one starts when the one before it has ended (the code today)
  Stale,      \* when Publish refuses a render of an older text:
              \*   "never"
              \*   "by date"        the post was saved after the render was recorded
              \*   "at the start"   the render's text is not the post's, looked at once, first
              \*   "at the end"     looked at first, and again in the step that marks the post published
              \*                    (the code today)
  Encoding,   \* how publishPost makes the slides smaller:
              \*   "one by one"       encode a slide, write it, take the next
              \*   "one at a time"    the same, and a second publish of that render waits
              \*   "all, then write"  encode every slide, then in one step: look at the flag again,
              \*                      write them all and set it (the code today)
  Removal     \* which older renders go, folder and row, when a render has ended:
              \*   "none"                       every render stays
              \*   "even in use"                all but the published one
              \*   "the newest smaller stays"   not one a publish is using, and the newest one with
              \*                                optimized = 1 is taken for the published one
              \*   "not in use"                 not one a publish is using, and not the published one
              \*                                (the code today)

None == [slides |-> 0, text |-> 0, after |-> 0]
NoWork == [stage |-> "idle", render |-> 0, slide |-> 0, read |-> [s \in 1..Slides |-> 0]]

VARIABLES
  text,       \* the text the post has now
  render,     \* [Renders -> [stage, text: the text it drew, savedAt: the post's text when it was recorded,
              \*              id: the id of its row]]
  rows,       \* the renders table: a sequence of render names, in the order of their ids
  optimized,  \* the renders whose row has optimized = 1
  encoded,    \* [Renders -> [slide -> how often the file on disk was made smaller]]
  publish,    \* [Publishes -> what a running publishPost holds]
  published   \* what the last publish that ended put out: the text on its slides, the post's text, and
              \* after: the id of the newest row at that moment, which stands for published_at

vars == <<text, render, rows, optimized, encoded, publish, published>>

Init ==
  /\ text = 1
  /\ render = [r \in Renders |-> [stage |-> "idle", text |-> 0, savedAt |-> 0, id |-> 0]]
  /\ rows = <<>>
  /\ optimized = {}
  /\ encoded = [r \in Renders |-> [s \in 1..Slides |-> 0]]
  /\ publish = [p \in Publishes |-> NoWork]
  /\ published = None

(* core/src/storage/posts.ts, updatePost: a save from any tab. *)
UpdatePost ==
  /\ text < MaxTexts
  /\ text' = text + 1
  /\ UNCHANGED <<render, rows, optimized, encoded, publish, published>>

(* api/src/features/renders/render.ts, POST /api/posts/:id/render up to its first await: findPost and compile,
   once inTurn has let the render before it of this post end. *)
StartRender(r) ==
  /\ render[r].stage = "idle"
  /\ Order = "in turn" => \A other \in Renders : render[other].stage \notin {"rendering", "recorded"}
  /\ render' = [render EXCEPT ![r].stage = "rendering", ![r].text = text]
  /\ UNCHANGED <<text, rows, optimized, encoded, publish, published>>

Recorded == {r \in Renders : render[r].id > 0}

(* The same route after renderSlides: the slides are on disk, and recordRender adds the row. *)
RecordRender(r) ==
  /\ render[r].stage = "rendering"
  /\ render' = [render EXCEPT ![r].stage = "recorded", ![r].savedAt = text, ![r].id = Cardinality(Recorded) + 1]
  /\ rows' = Append(rows, r)
  /\ UNCHANGED <<text, optimized, encoded, publish, published>>

LatestRender == rows[Len(rows)]
Kept == {rows[i] : i \in 1..Len(rows)}   \* the renders that have a row, and their folder
Publishing(p) == publish[p].stage = "encoding"
InUse == {publish[p].render : p \in {q \in Publishes : Publishing(q)}}

NewestOf(some) == {r \in some : \A other \in some : render[other].id <= render[r].id}

(* core/src/storage/renders.ts, publishedRender: ORDER BY (created_at <= published_at) DESC, id DESC. *)
PublishedRender ==
  LET smaller == Kept \cap optimized
      before == {r \in smaller : render[r].id <= published.after}
  IN IF published = None THEN {}
     ELSE IF Removal = "the newest smaller stays" \/ before = {} THEN NewestOf(smaller)
     ELSE NewestOf(before)

(* core/src/render/old-renders.ts, removeOldRenders: after the answer was sent, still in the post's turn. *)
RemoveOldRenders(r) ==
  /\ render[r].stage = "recorded"
  /\ LET held == IF Removal = "even in use" THEN {} ELSE InUse
         stay == IF Removal = "none" THEN Kept ELSE {LatestRender} \cup PublishedRender \cup held
     IN rows' = SelectSeq(rows, LAMBDA other : other \in stay)
  /\ render' = [render EXCEPT ![r].stage = "ended"]
  /\ UNCHANGED <<text, optimized, encoded, publish, published>>

RefusedAtStart(r) ==
  \/ Stale = "by date" /\ text > render[r].savedAt
  \/ Stale \in {"at the start", "at the end"} /\ text # render[r].text
RefusedAtEnd(r) == Stale = "at the end" /\ text # render[r].text

(* core/src/publish/index.ts, the last lines of publishPost: findPost, refuseAnOlderText and setPostStatus. *)
SetPostStatus(p, r) ==
  /\ publish' = [publish EXCEPT ![p].stage = IF RefusedAtEnd(r) THEN "refused" ELSE "done"]
  /\ published' = IF RefusedAtEnd(r) THEN published ELSE [slides |-> render[r].text, text |-> text,
                                                               after |-> Cardinality(Recorded)]

(* core/src/publish/index.ts, publishPost up to its first await: findPost, latestRender, refuseAnOlderText and the *)
(* optimized flag, then optimizeOutputDir reads the first slide.                                                          *)
PublishPost(p) ==
  /\ publish[p].stage = "idle"
  /\ rows # <<>>
  /\ LET r == LatestRender IN
     /\ Encoding = "one at a time" => \A other \in Publishes : ~(Publishing(other) /\ publish[other].render = r)
     /\ IF RefusedAtStart(r)
        THEN publish' = [publish EXCEPT ![p].stage = "refused"] /\ UNCHANGED published
        ELSE IF r \in optimized
        THEN SetPostStatus(p, r)
        ELSE /\ publish' = [publish EXCEPT ![p] = [stage |-> "encoding", render |-> r, slide |-> 1,
                                                   read |-> [NoWork.read EXCEPT ![1] = encoded[r][1]]]]
             /\ UNCHANGED published
  /\ UNCHANGED <<text, render, rows, optimized, encoded>>

(* core/src/publish/optimize.ts, optimizeOutputDir after sharp has encoded what was read: the next slide is read. *)
(* After the last one publishPost looks at the flag again (findRender), writeSlides writes them all,               *)
(* markRenderOptimized and setPostStatus, with no await between. With "one by one" each slide is written at once.  *)
(* When the render has gone meanwhile, the next slide can't be read, and after the last one there is no row, so     *)
(* nothing is written and the post is still marked published.                                                      *)
OptimizeSlideFile(p) ==
  /\ Publishing(p)
  /\ LET r == publish[p].render
         s == publish[p].slide
         last == s = Slides
         there == r \in Kept
         smaller == publish[p].read[s] + 1
     IN
     /\ encoded' = IF Encoding = "all, then write"
                   THEN IF last /\ there /\ r \notin optimized
                        THEN [encoded EXCEPT ![r] = [i \in 1..Slides |-> publish[p].read[i] + 1]]
                        ELSE encoded
                   ELSE [encoded EXCEPT ![r][s] = smaller]
     /\ IF last
        THEN /\ optimized' = IF there THEN optimized \cup {r} ELSE optimized
             /\ SetPostStatus(p, r)
        ELSE /\ publish' = IF there
                           THEN [publish EXCEPT ![p].slide = s + 1, ![p].read[s + 1] = encoded[r][s + 1]]
                           ELSE [publish EXCEPT ![p].stage = "stopped"]
             /\ UNCHANGED <<optimized, published>>
  /\ UNCHANGED <<text, render, rows>>

(* The process is killed, or a slide can't be read: publishPost never reaches its last lines. A stop inside     *)
(* writeSlides, or between it and markRenderOptimized, is not in the model.                                      *)
PublishStops(p) ==
  /\ Publishing(p)
  /\ publish' = [publish EXCEPT ![p].stage = "stopped"]
  /\ UNCHANGED <<text, render, rows, optimized, encoded, published>>

Next ==
  \/ UpdatePost
  \/ \E r \in Renders : StartRender(r)
  \/ \E r \in Renders : RecordRender(r)
  \/ \E r \in Renders : RemoveOldRenders(r)
  \/ \E p \in Publishes : PublishPost(p)
  \/ \E p \in Publishes : OptimizeSlideFile(p)
  \/ \E p \in Publishes : PublishStops(p)

Spec == Init /\ [][Next]_vars

(* The published slides show the text the post had when it was published. *)
PublishedSlidesShowTheText == published.slides = published.text

(* The newest render is the render of the newest text that was rendered. *)
TheNewestRenderHasTheNewestText ==
  rows # <<>> => \A i \in 1..Len(rows) : render[rows[i]].text <= render[LatestRender].text

(* A slide is made smaller at most once. *)
ASlideIsMadeSmallerOnce == \A r \in Renders, s \in 1..Slides : encoded[r][s] <= 1

(* While a post is published, a render that was made smaller and has the published text is still there. *)
ThePublishedSlidesExist ==
  published # None => \E r \in Kept \cap optimized : render[r].text = published.slides
=============================================================================
