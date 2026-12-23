------------------------------- MODULE Saving -------------------------------
(***************************************************************************)
(* An editor saves a post by itself while someone types. One tab writes a  *)
(* new post; other tabs open it once it exists. Requests and their answers *)
(* can get lost, the session can end, and someone can leave the editor.    *)
(* A post's version is its text: each typed text has a number of its own.  *)
(***************************************************************************)
EXTENDS Naturals, Sequences, FiniteSets

CONSTANTS
  Writer,       \* the tab that starts a new post
  Readers,      \* the tabs that open it later
  MaxTyped,     \* how often someone types, in all tabs together
  MaxFailures,  \* how many saves fail
  FirstSave,    \* what the server does when the first save of a post comes twice:
                \*   "makes another"  each POST makes a post
                \*   "finds it"       the page names the post, and a repeat gets the post that is there
                \*   "stores it"      the same, and the repeat's text is stored in it (the code today, for a save
                \*                   that doesn't say what it began from)
  Retries,      \* TRUE: a failed save is tried again by itself (the code today). FALSE: nothing does that
  SignedOut,    \* what a save does when the session has ended:
                \*   "leaves"  the page becomes the sign-in page
                \*   "stays"   the editor stays and says that the save failed (the code today)
  Compares,     \* which saves the server compares with the post's version:
                \*   "nothing"     the last save wins, whichever tab sent it
                \*   "updates"     a PUT says which version it began from, a first save sent twice doesn't
                \*   "every save"  a first save says that it began from nothing (the code today)
  KnowsItsOwn,  \* TRUE: a refused page looks for the server's text among those it sent without hearing back
                \* (the code today). FALSE: it asks at once
  LeavingSaves  \* TRUE: leaving the editor saves first, and asks when that fails (the code today).
                \* FALSE: the page goes at once

Tabs == {Writer} \cup Readers
NoText == [from |-> "nobody", text |-> 0]
NoRequest == [stage |-> "none", id |-> 0, text |-> 0, basedOn |-> 0, found |-> NoText]
NoQuestion == [id |-> 0, found |-> NoText]
NoUndo == [text |-> 0, question |-> NoQuestion]

VARIABLES
  typed,     \* how often someone typed: each text has a number of its own
  failures,  \* saves that failed so far
  session,   \* TRUE while the server accepts the session
  posts,     \* the posts table: a sequence of [by, from, text], from the tab whose text it is
  page,      \* [Tabs -> "closed", "editor", "sign-in", "left", or "given up" after Leave without saving]
  text,      \* [Tabs -> the text on the screen]
  id,        \* [Tabs -> the queue's post id, 0 before the first save is answered]
  label,     \* [Tabs -> what the bar says]
  dirty,     \* [Tabs -> the editor's dirty state]
  timer,     \* [Tabs -> TRUE while a save is planned: the autosave timer]
  again,     \* [Tabs -> the queue's again flag]
  request,   \* [Tabs -> the save on its way: "sent", "stored", or "refused" with the text that was found]
  stored,    \* [Tabs -> the last text of this tab that the server stored]
  owed,      \* [Tabs -> TRUE after a failed save, until the text on the screen is stored]
  leaving,   \* [Tabs -> TRUE while a click on a link, Back or Sign out waits for the save]
  version,   \* [Tabs -> the text the queue's next save began from, 0 for none]
  unheard,   \* [Tabs -> the texts sent without hearing back]
  asked,     \* [Tabs -> the text the line asks about]
  undo,      \* [Tabs -> the text and the question that Undo brings back]
  shown,     \* [Tabs -> the server's text as someone at this tab last knew it: opened, saved, loaded, asked about]
  unasked    \* TRUE once a tab replaced another tab's text that it had not shown

question == <<version, unheard, asked, undo, shown, unasked>>
vars == <<typed, failures, session, posts, page, text, id, label, dirty, timer, again, request, stored, owed, leaving,
          question>>

Init ==
  /\ typed = 0
  /\ failures = 0
  /\ session = TRUE
  /\ posts = <<>>
  /\ page = [t \in Tabs |-> IF t = Writer THEN "editor" ELSE "closed"]
  /\ text = [t \in Tabs |-> 0]
  /\ id = [t \in Tabs |-> 0]
  /\ label = [t \in Tabs |-> "New post"]
  /\ dirty = [t \in Tabs |-> FALSE]
  /\ timer = [t \in Tabs |-> FALSE]
  /\ again = [t \in Tabs |-> FALSE]
  /\ request = [t \in Tabs |-> NoRequest]
  /\ stored = [t \in Tabs |-> 0]
  /\ owed = [t \in Tabs |-> FALSE]
  /\ leaving = [t \in Tabs |-> FALSE]
  /\ version = [t \in Tabs |-> 0]
  /\ unheard = [t \in Tabs |-> {}]
  /\ asked = [t \in Tabs |-> NoQuestion]
  /\ undo = [t \in Tabs |-> NoUndo]
  /\ shown = [t \in Tabs |-> 0]
  /\ unasked = FALSE

Asks(t) == asked[t] # NoQuestion

(* EditorIsland.tsx, the effect that loads the post in the address: GET /api/posts/:id. *)
OpenPost(t) ==
  /\ page[t] = "closed"
  /\ session
  /\ posts # <<>>
  /\ page' = [page EXCEPT ![t] = "editor"]
  /\ text' = [text EXCEPT ![t] = posts[1].text]
  /\ stored' = [stored EXCEPT ![t] = posts[1].text]
  /\ id' = [id EXCEPT ![t] = 1]
  /\ label' = [label EXCEPT ![t] = "Saved"]
  /\ version' = [version EXCEPT ![t] = posts[1].text]
  /\ shown' = [shown EXCEPT ![t] = posts[1].text]
  /\ UNCHANGED <<typed, failures, session, posts, dirty, timer, again, request, owed, leaving>>
  /\ UNCHANGED <<unheard, asked, undo, unasked>>

(* EditorIsland.tsx, write and onSourceChange; the autosave effect starts its 900 ms again. The line stays, *)
(* and an offered Undo ends.                                                                                *)
Type(t) ==
  /\ page[t] = "editor"
  /\ typed < MaxTyped
  /\ typed' = typed + 1
  /\ text' = [text EXCEPT ![t] = typed + 1]
  /\ dirty' = [dirty EXCEPT ![t] = TRUE]
  /\ label' = [label EXCEPT ![t] = IF Asks(t) THEN "Waiting" ELSE "Unsaved"]
  /\ timer' = [timer EXCEPT ![t] = TRUE]
  /\ undo' = [undo EXCEPT ![t] = NoUndo]
  /\ UNCHANGED <<failures, session, posts, page, id, again, request, stored, owed, leaving>>
  /\ UNCHANGED <<version, unheard, asked, shown, unasked>>

(* saveQueue.ts, save(): one request at a time. A second call sets again. run() reads the text and sends it, *)
(* with the queue's key while the post has no id, and with the version it began from. While the line asks,   *)
(* it sends nothing.                                                                                         *)
Sent(post, words, basedOn) ==
  [stage |-> "sent", id |-> post, text |-> words, basedOn |-> basedOn, found |-> NoText]

Save(t) ==
  IF Asks(t)
  THEN UNCHANGED <<again, request, label>>
  ELSE IF request[t] # NoRequest
  THEN /\ again' = [again EXCEPT ![t] = TRUE]
       /\ UNCHANGED <<request, label>>
  ELSE /\ request' = [request EXCEPT ![t] = Sent(id[t], text[t], version[t])]
       /\ label' = [label EXCEPT ![t] = "Saving"]
       /\ UNCHANGED again

(* EditorIsland.tsx, the autosave effect's timeout. *)
Autosave(t) ==
  /\ page[t] = "editor"
  /\ timer[t]
  /\ timer' = [timer EXCEPT ![t] = FALSE]
  /\ Save(t)
  /\ UNCHANGED <<typed, failures, session, posts, page, text, id, dirty, stored, owed, leaving>>
  /\ UNCHANGED question

(* EditorIsland.tsx, the Save button: it is off with nothing to save, while a save runs, and while the line asks. *)
PressSave(t) ==
  /\ page[t] = "editor"
  /\ dirty[t]
  /\ label[t] # "Saving"
  /\ ~Asks(t)
  /\ Save(t)
  /\ UNCHANGED <<typed, failures, session, posts, page, text, id, dirty, timer, stored, owed, leaving>>
  /\ UNCHANGED question

Written(t) == {i \in 1..Len(posts) : posts[i].by = t}
Stores(t) == [stored EXCEPT ![t] = request[t].text]
Answered(t, post) == [request EXCEPT ![t].stage = "stored", ![t].id = post]

Found(post) == [from |-> posts[post].from, text |-> posts[post].text]
Refused(t, post) == [request EXCEPT ![t].stage = "refused", ![t].id = post, ![t].found = Found(post)]

(* updatePost in core/src/storage/posts.ts: the text of a post is replaced. *)
Replace(t, post) ==
  /\ posts' = [posts EXCEPT ![post].from = t, ![post].text = request[t].text]
  /\ stored' = Stores(t)
  /\ unasked' = (unasked \/ (posts[post].from # t /\ posts[post].text # shown[t]))

(* core/src/storage/posts.ts, createPost: one transaction. It looks for the post by the page's key, so the post *)
(* this tab wrote. A save that says it began from nothing is refused when the post is there.                    *)
CreatePost(t) ==
  /\ request[t].stage = "sent"
  /\ request[t].id = 0
  /\ session
  /\ IF FirstSave = "makes another" \/ Written(t) = {}
     THEN /\ posts' = Append(posts, [by |-> t, from |-> t, text |-> request[t].text])
          /\ request' = Answered(t, Len(posts) + 1)
          /\ stored' = Stores(t)
          /\ UNCHANGED unasked
     ELSE LET post == CHOOSE i \in Written(t) : TRUE IN
          IF Compares = "every save"
          THEN /\ request' = Refused(t, post)
               /\ UNCHANGED <<posts, stored, unasked>>
          ELSE /\ request' = Answered(t, post)
               /\ IF FirstSave = "stores it"
                  THEN Replace(t, post)
                  ELSE UNCHANGED <<posts, stored, unasked>>
  /\ UNCHANGED <<typed, failures, session, page, text, id, label, dirty, timer, again, owed, leaving>>
  /\ UNCHANGED <<version, unheard, asked, undo, shown>>

(* core/src/storage/posts.ts, updatePost: one transaction. On another version than the save began from, it *)
(* stores nothing and the answer is 409 with the post as it is.                                             *)
UpdatePost(t) ==
  /\ request[t].stage = "sent"
  /\ request[t].id # 0
  /\ session
  /\ IF Compares # "nothing" /\ request[t].basedOn # posts[request[t].id].text
     THEN /\ request' = Refused(t, request[t].id)
          /\ UNCHANGED <<posts, stored, unasked>>
     ELSE /\ request' = Answered(t, request[t].id)
          /\ Replace(t, request[t].id)
  /\ UNCHANGED <<typed, failures, session, page, text, id, label, dirty, timer, again, owed, leaving>>
  /\ UNCHANGED <<version, unheard, asked, undo, shown>>

(* saveQueue.ts, run() after the await, and onSaved in EditorIsland.tsx. A current text clears dirty, *)
(* which stops the timer. With again set, the loop sends the text of this moment if it is another one. *)
(* leaving.ts, saved(): the click that waited goes on, or waits for the text typed since.              *)
OnSaved(t) ==
  LET current == request[t].text = text[t] IN
  /\ request[t].stage = "stored"
  /\ page' = [page EXCEPT ![t] = IF leaving[t] /\ current THEN "left" ELSE @]
  /\ leaving' = [leaving EXCEPT ![t] = @ /\ ~current]
  /\ id' = [id EXCEPT ![t] = request[t].id]
  /\ dirty' = [dirty EXCEPT ![t] = @ /\ ~current]
  /\ timer' = [timer EXCEPT ![t] = @ /\ ~current]
  /\ again' = [again EXCEPT ![t] = FALSE]
  /\ owed' = [owed EXCEPT ![t] = @ /\ stored[t] # text[t]]
  /\ IF (again[t] \/ leaving[t]) /\ ~current
     THEN /\ request' = [request EXCEPT ![t] = Sent(request[t].id, text[t], request[t].text)]
          /\ label' = [label EXCEPT ![t] = "Saving"]
     ELSE /\ request' = [request EXCEPT ![t] = NoRequest]
          /\ label' = [label EXCEPT ![t] = IF current THEN "Saved" ELSE "Unsaved"]
  /\ version' = [version EXCEPT ![t] = request[t].text]
  /\ unheard' = [unheard EXCEPT ![t] = {}]
  /\ shown' = [shown EXCEPT ![t] = request[t].text]
  /\ UNCHANGED <<typed, failures, session, posts, text, stored>>
  /\ UNCHANGED <<asked, undo, unasked>>

(* saveQueue.ts, the catch of a 409: the server has another text than the one this save began from. If it is *)
(* one this page sent without hearing back, the queue takes its version and saves again, unless the editor   *)
(* was left. Otherwise the line asks, no try is planned, and leaving.ts, failed(), asks a click that waits.   *)
OnRefused(t) ==
  LET found == request[t].found
      own == KnowsItsOwn /\ found.text \in unheard[t] \cup {request[t].text} IN
  /\ request[t].stage = "refused"
  /\ again' = [again EXCEPT ![t] = FALSE]
  /\ unheard' = [unheard EXCEPT ![t] = {}]
  /\ id' = [id EXCEPT ![t] = request[t].id]
  /\ version' = [version EXCEPT ![t] = found.text]
  /\ IF own
     THEN /\ request' = [request EXCEPT ![t] = IF page[t] = "editor"
                                                  THEN Sent(request[t].id, text[t], found.text)
                                                  ELSE NoRequest]
          /\ UNCHANGED <<label, owed, asked>>
     ELSE /\ request' = [request EXCEPT ![t] = NoRequest]
          /\ label' = [label EXCEPT ![t] = "Waiting"]
          /\ owed' = [owed EXCEPT ![t] = TRUE]
          /\ asked' = [asked EXCEPT ![t] = [id |-> request[t].id, found |-> found]]
  /\ UNCHANGED <<typed, failures, session, posts, page, text, dirty, timer, stored, leaving>>
  /\ UNCHANGED <<undo, shown, unasked>>

(* EditorIsland.tsx, "Keep mine": the text is saved over the version the line asked about. *)
KeepMine(t) ==
  /\ page[t] = "editor"
  /\ Asks(t)
  /\ ~leaving[t]
  /\ asked' = [asked EXCEPT ![t] = NoQuestion]
  /\ shown' = [shown EXCEPT ![t] = asked[t].found.text]
  /\ request' = [request EXCEPT ![t] = Sent(id[t], text[t], version[t])]
  /\ label' = [label EXCEPT ![t] = "Saving"]
  /\ UNCHANGED <<typed, failures, session, posts, page, text, id, dirty, timer, again, stored, owed, leaving>>
  /\ UNCHANGED <<version, unheard, undo, unasked>>

(* EditorIsland.tsx, "Load the newer text": the editor shows the other text, and a toast offers Undo. *)
LoadTheNewerText(t) ==
  /\ page[t] = "editor"
  /\ Asks(t)
  /\ ~leaving[t]
  /\ undo' = [undo EXCEPT ![t] = [text |-> text[t], question |-> asked[t]]]
  /\ text' = [text EXCEPT ![t] = asked[t].found.text]
  /\ stored' = [stored EXCEPT ![t] = asked[t].found.text]
  /\ asked' = [asked EXCEPT ![t] = NoQuestion]
  /\ shown' = [shown EXCEPT ![t] = asked[t].found.text]
  /\ label' = [label EXCEPT ![t] = "Saved"]
  /\ dirty' = [dirty EXCEPT ![t] = FALSE]
  /\ timer' = [timer EXCEPT ![t] = FALSE]
  /\ owed' = [owed EXCEPT ![t] = FALSE]
  /\ UNCHANGED <<typed, failures, session, posts, page, id, again, request, leaving>>
  /\ UNCHANGED <<version, unheard, unasked>>

(* EditorIsland.tsx, "Undo" in that toast: this tab's text is back, and so is the question. *)
Undo(t) ==
  /\ page[t] = "editor"
  /\ undo[t] # NoUndo
  /\ text' = [text EXCEPT ![t] = undo[t].text]
  /\ asked' = [asked EXCEPT ![t] = undo[t].question]
  /\ undo' = [undo EXCEPT ![t] = NoUndo]
  /\ label' = [label EXCEPT ![t] = "Waiting"]
  /\ dirty' = [dirty EXCEPT ![t] = TRUE]
  /\ timer' = [timer EXCEPT ![t] = TRUE]
  /\ owed' = [owed EXCEPT ![t] = TRUE]
  /\ UNCHANGED <<typed, failures, session, posts, page, id, again, request, stored, leaving>>
  /\ UNCHANGED <<version, unheard, shown, unasked>>

(* saveQueue.ts, the catch: again is dropped, onError in EditorIsland.tsx says "Save failed", and planRetry *)
(* starts a timer. The waits between tries, and the 400 and 404 that are not tried again, are left out.     *)
(* A click that waits goes on waiting, and leaving.ts, failed(), asks.                                      *)
OnError(t) ==
  /\ failures' = failures + 1
  /\ request' = [request EXCEPT ![t] = NoRequest]
  /\ again' = [again EXCEPT ![t] = FALSE]
  /\ label' = [label EXCEPT ![t] = "Save failed"]
  /\ timer' = [timer EXCEPT ![t] = @ \/ (Retries /\ page[t] = "editor")]
  /\ owed' = [owed EXCEPT ![t] = TRUE]
  /\ UNCHANGED <<typed, session, posts, text, id, dirty, stored, leaving>>
  /\ UNCHANGED <<version, asked, undo, shown, unasked>>

NothingWasHeard(t) == unheard' = [unheard EXCEPT ![t] = @ \cup {request[t].text}]

(* The network is down, or the server answers with an error: nothing is stored. *)
SaveIsLost(t) ==
  /\ failures < MaxFailures
  /\ request[t].stage = "sent"
  /\ OnError(t)
  /\ NothingWasHeard(t)
  /\ UNCHANGED page

(* The server stored or refused the text, and its answer never reaches the page. *)
AnswerIsLost(t) ==
  /\ failures < MaxFailures
  /\ request[t].stage \in {"stored", "refused"}
  /\ OnError(t)
  /\ NothingWasHeard(t)
  /\ UNCHANGED page

(* The session ends: a password change, a sign-out elsewhere, its age, or Ward not answering. *)
SessionEnds ==
  /\ session
  /\ session' = FALSE
  /\ UNCHANGED <<typed, failures, posts, page, text, id, label, dirty, timer, again, request, stored, owed, leaving>>
  /\ UNCHANGED question

(* Someone signs in again, in another tab. *)
SignIn ==
  /\ ~session
  /\ session' = TRUE
  /\ UNCHANGED <<typed, failures, posts, page, text, id, label, dirty, timer, again, request, stored, owed, leaving>>
  /\ UNCHANGED question

(* EditorIsland.tsx, create and update pass skipAuthRedirect, so a 401 reaches onError. Before that,     *)
(* api() in ui/src/lib/api.ts called redirectToLogin, and the page with its text was gone ("leaves").     *)
SaveIsRefused(t) ==
  /\ failures < MaxFailures
  /\ request[t].stage = "sent"
  /\ ~session
  /\ OnError(t)
  /\ page' = [page EXCEPT ![t] = IF SignedOut = "leaves" THEN "sign-in" ELSE @]
  /\ UNCHANGED unheard

(* leaving.ts, leave(): a link, Back, or Sign out, whose own request (SessionEnds) goes out after it. *)
Leave(t) ==
  /\ page[t] = "editor"
  /\ ~leaving[t]
  /\ IF LeavingSaves /\ dirty[t]
     THEN /\ leaving' = [leaving EXCEPT ![t] = TRUE]
          /\ Save(t)
          /\ UNCHANGED <<page, timer>>
     ELSE /\ page' = [page EXCEPT ![t] = "left"]
          /\ timer' = [timer EXCEPT ![t] = FALSE]
          /\ UNCHANGED <<again, request, label, leaving>>
  /\ UNCHANGED <<typed, failures, session, posts, text, id, dirty, stored, owed>>
  /\ UNCHANGED question

(* LeaveDialog.tsx. It opens after a failed save or five seconds, and at once while the line asks, so at any *)
(* moment here.                                                                                              *)
Stay(t) ==
  /\ leaving[t]
  /\ leaving' = [leaving EXCEPT ![t] = FALSE]
  /\ UNCHANGED <<typed, failures, session, posts, page, text, id, label, dirty, timer, again, request, stored, owed>>
  /\ UNCHANGED question

LeaveWithoutSaving(t) ==
  /\ leaving[t]
  /\ leaving' = [leaving EXCEPT ![t] = FALSE]
  /\ page' = [page EXCEPT ![t] = "given up"]
  /\ timer' = [timer EXCEPT ![t] = FALSE]
  /\ UNCHANGED <<typed, failures, session, posts, text, id, label, dirty, again, request, stored, owed>>
  /\ UNCHANGED question

(* EditorIsland.tsx, onVisibility: the page is hidden. *)
HidePage(t) ==
  /\ page[t] = "editor"
  /\ dirty[t]
  /\ Save(t)
  /\ UNCHANGED <<typed, failures, session, posts, page, text, id, dirty, timer, stored, owed, leaving>>
  /\ UNCHANGED question

Next ==
  \/ \E t \in Readers : OpenPost(t)
  \/ \E t \in Tabs : Type(t)
  \/ \E t \in Tabs : Autosave(t)
  \/ \E t \in Tabs : PressSave(t)
  \/ \E t \in Tabs : CreatePost(t)
  \/ \E t \in Tabs : UpdatePost(t)
  \/ \E t \in Tabs : OnSaved(t)
  \/ \E t \in Tabs : OnRefused(t)
  \/ \E t \in Tabs : KeepMine(t)
  \/ \E t \in Tabs : LoadTheNewerText(t)
  \/ \E t \in Tabs : Undo(t)
  \/ \E t \in Tabs : SaveIsLost(t)
  \/ \E t \in Tabs : AnswerIsLost(t)
  \/ \E t \in Tabs : SaveIsRefused(t)
  \/ \E t \in Tabs : Leave(t)
  \/ \E t \in Tabs : Stay(t)
  \/ \E t \in Tabs : LeaveWithoutSaving(t)
  \/ \E t \in Tabs : HidePage(t)
  \/ SessionEnds
  \/ SignIn

Spec == Init /\ [][Next]_vars

(* A post that was written once exists once. *)
APostExistsOnce == \A t \in Tabs : Cardinality(Written(t)) <= 1

(* After a failed save the editor says so until the text is saved: it is still there, and it *)
(* never says "Saved" or "New post". Leave without saving ends that.                         *)
AFailedSaveIsSaid ==
  \A t \in Tabs : owed[t] /\ page[t] # "given up" =>
    page[t] = "editor" /\ label[t] \in {"Unsaved", "Saving", "Save failed", "Waiting"}

(* A save that failed is planned again without anyone typing. *)
AFailedSaveIsTriedAgain ==
  \A t \in Tabs : page[t] = "editor" /\ label[t] = "Save failed" => timer[t]

(* An editor that was left has its text stored, unless someone chose to leave without saving. *)
ALeftTextIsStored ==
  \A t \in Tabs : page[t] = "left" => stored[t] = text[t]

(* A tab replaces another tab's text only when someone at that tab knew it: it was opened or loaded *)
(* there, or the line asked about it.                                                               *)
ANewerTextIsReplacedOnlyWhenAsked == ~unasked

(* A lost answer isn't somebody else: the line never asks a tab about a text of its own. *)
NobodyIsAskedAboutTheirOwnText == \A t \in Tabs : asked[t].found.from # t
=============================================================================
