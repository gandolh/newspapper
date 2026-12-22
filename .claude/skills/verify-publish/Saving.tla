------------------------------- MODULE Saving -------------------------------
(***************************************************************************)
(* An editor saves a post by itself while someone types. One tab writes a  *)
(* new post; other tabs open it once it exists. Requests and their answers *)
(* can get lost, the session can end, and someone can leave the editor.    *)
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
                \*   "stores it"      the same, and the repeat's text is stored in it (the code today)
  Retries,      \* TRUE: a failed save is tried again by itself (the code today). FALSE: nothing does that
  SignedOut,    \* what a save does when the session has ended:
                \*   "leaves"  the page becomes the sign-in page
                \*   "stays"   the editor stays and says that the save failed (the code today)
  LeavingSaves  \* TRUE: leaving the editor saves first, and asks when that fails (the code today).
                \* FALSE: the page goes at once

Tabs == {Writer} \cup Readers
NoRequest == [stage |-> "none", id |-> 0, text |-> 0]

VARIABLES
  typed,     \* how often someone typed: each text has a number of its own
  failures,  \* saves that failed so far
  session,   \* TRUE while the server accepts the session
  posts,     \* the posts table: a sequence of [by, text]
  page,      \* [Tabs -> "closed", "editor", "sign-in", "left", or "given up" after Leave without saving]
  text,      \* [Tabs -> the text on the screen]
  id,        \* [Tabs -> the queue's post id, 0 before the first save is answered]
  label,     \* [Tabs -> what the bar says]
  dirty,     \* [Tabs -> the editor's dirty state]
  timer,     \* [Tabs -> TRUE while a save is planned: the autosave timer]
  again,     \* [Tabs -> the queue's again flag]
  request,   \* [Tabs -> the save on its way: "sent" or "stored"]
  stored,    \* [Tabs -> the last text of this tab that the server stored]
  owed,      \* [Tabs -> TRUE after a failed save, until the text on the screen is stored]
  leaving    \* [Tabs -> TRUE while a click on a link, Back or Sign out waits for the save]

vars == <<typed, failures, session, posts, page, text, id, label, dirty, timer, again, request, stored, owed, leaving>>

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
  /\ UNCHANGED <<typed, failures, session, posts, dirty, timer, again, request, owed, leaving>>

(* EditorIsland.tsx, write and onSourceChange; the autosave effect starts its 900 ms again. *)
Type(t) ==
  /\ page[t] = "editor"
  /\ typed < MaxTyped
  /\ typed' = typed + 1
  /\ text' = [text EXCEPT ![t] = typed + 1]
  /\ dirty' = [dirty EXCEPT ![t] = TRUE]
  /\ label' = [label EXCEPT ![t] = "Unsaved"]
  /\ timer' = [timer EXCEPT ![t] = TRUE]
  /\ UNCHANGED <<failures, session, posts, page, id, again, request, stored, owed, leaving>>

(* saveQueue.ts, save(): one request at a time. A second call sets again. run() reads the text and sends it, *)
(* with the queue's key while the post has no id.                                                            *)
Save(t) ==
  IF request[t] # NoRequest
  THEN /\ again' = [again EXCEPT ![t] = TRUE]
       /\ UNCHANGED <<request, label>>
  ELSE /\ request' = [request EXCEPT ![t] = [stage |-> "sent", id |-> id[t], text |-> text[t]]]
       /\ label' = [label EXCEPT ![t] = "Saving"]
       /\ UNCHANGED again

(* EditorIsland.tsx, the autosave effect's timeout. *)
Autosave(t) ==
  /\ page[t] = "editor"
  /\ timer[t]
  /\ timer' = [timer EXCEPT ![t] = FALSE]
  /\ Save(t)
  /\ UNCHANGED <<typed, failures, session, posts, page, text, id, dirty, stored, owed, leaving>>

(* EditorIsland.tsx, the Save button: disabled={!dirty || saveState === "saving"}. *)
PressSave(t) ==
  /\ page[t] = "editor"
  /\ dirty[t]
  /\ label[t] # "Saving"
  /\ Save(t)
  /\ UNCHANGED <<typed, failures, session, posts, page, text, id, dirty, timer, stored, owed, leaving>>

Written(t) == {i \in 1..Len(posts) : posts[i].by = t}
Stores(t) == [stored EXCEPT ![t] = request[t].text]
Answered(t, post) == [request EXCEPT ![t].stage = "stored", ![t].id = post]

(* core/src/storage/posts.ts, createPost: one transaction. It looks for the post by the page's key, so the post *)
(* this tab wrote.                                                                                              *)
CreatePost(t) ==
  /\ request[t].stage = "sent"
  /\ request[t].id = 0
  /\ session
  /\ IF FirstSave = "makes another" \/ Written(t) = {}
     THEN /\ posts' = Append(posts, [by |-> t, text |-> request[t].text])
          /\ request' = Answered(t, Len(posts) + 1)
          /\ stored' = Stores(t)
     ELSE LET post == CHOOSE i \in Written(t) : TRUE IN
          /\ request' = Answered(t, post)
          /\ IF FirstSave = "stores it"
             THEN posts' = [posts EXCEPT ![post].text = request[t].text] /\ stored' = Stores(t)
             ELSE UNCHANGED <<posts, stored>>
  /\ UNCHANGED <<typed, failures, session, page, text, id, label, dirty, timer, again, owed, leaving>>

(* core/src/storage/posts.ts, updatePost: one transaction. The last save wins, whichever tab sent it. *)
UpdatePost(t) ==
  /\ request[t].stage = "sent"
  /\ request[t].id # 0
  /\ session
  /\ posts' = [posts EXCEPT ![request[t].id].text = request[t].text]
  /\ request' = Answered(t, request[t].id)
  /\ stored' = Stores(t)
  /\ UNCHANGED <<typed, failures, session, page, text, id, label, dirty, timer, again, owed, leaving>>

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
     THEN /\ request' = [request EXCEPT ![t] = [stage |-> "sent", id |-> request[t].id, text |-> text[t]]]
          /\ label' = [label EXCEPT ![t] = "Saving"]
     ELSE /\ request' = [request EXCEPT ![t] = NoRequest]
          /\ label' = [label EXCEPT ![t] = IF current THEN "Saved" ELSE "Unsaved"]
  /\ UNCHANGED <<typed, failures, session, posts, text, stored>>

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

(* The network is down, or the server answers with an error: nothing is stored. *)
SaveIsLost(t) ==
  /\ failures < MaxFailures
  /\ request[t].stage = "sent"
  /\ OnError(t)
  /\ UNCHANGED page

(* The server stored the text, and its answer never reaches the page. *)
AnswerIsLost(t) ==
  /\ failures < MaxFailures
  /\ request[t].stage = "stored"
  /\ OnError(t)
  /\ UNCHANGED page

(* The session ends: a password change, a sign-out elsewhere, its age, or Ward not answering. *)
SessionEnds ==
  /\ session
  /\ session' = FALSE
  /\ UNCHANGED <<typed, failures, posts, page, text, id, label, dirty, timer, again, request, stored, owed, leaving>>

(* Someone signs in again, in another tab. *)
SignIn ==
  /\ ~session
  /\ session' = TRUE
  /\ UNCHANGED <<typed, failures, posts, page, text, id, label, dirty, timer, again, request, stored, owed, leaving>>

(* EditorIsland.tsx, create and update pass skipAuthRedirect, so a 401 reaches onError. Before that,     *)
(* api() in ui/src/lib/api.ts called redirectToLogin, and the page with its text was gone ("leaves").     *)
SaveIsRefused(t) ==
  /\ failures < MaxFailures
  /\ request[t].stage = "sent"
  /\ ~session
  /\ OnError(t)
  /\ page' = [page EXCEPT ![t] = IF SignedOut = "leaves" THEN "sign-in" ELSE @]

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

(* LeaveDialog.tsx. It opens after a failed save or five seconds, so at any moment here. *)
Stay(t) ==
  /\ leaving[t]
  /\ leaving' = [leaving EXCEPT ![t] = FALSE]
  /\ UNCHANGED <<typed, failures, session, posts, page, text, id, label, dirty, timer, again, request, stored, owed>>

LeaveWithoutSaving(t) ==
  /\ leaving[t]
  /\ leaving' = [leaving EXCEPT ![t] = FALSE]
  /\ page' = [page EXCEPT ![t] = "given up"]
  /\ timer' = [timer EXCEPT ![t] = FALSE]
  /\ UNCHANGED <<typed, failures, session, posts, text, id, label, dirty, again, request, stored, owed>>

(* EditorIsland.tsx, onVisibility: the page is hidden. *)
HidePage(t) ==
  /\ page[t] = "editor"
  /\ dirty[t]
  /\ Save(t)
  /\ UNCHANGED <<typed, failures, session, posts, page, text, id, dirty, timer, stored, owed, leaving>>

Next ==
  \/ \E t \in Readers : OpenPost(t)
  \/ \E t \in Tabs : Type(t)
  \/ \E t \in Tabs : Autosave(t)
  \/ \E t \in Tabs : PressSave(t)
  \/ \E t \in Tabs : CreatePost(t)
  \/ \E t \in Tabs : UpdatePost(t)
  \/ \E t \in Tabs : OnSaved(t)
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
    page[t] = "editor" /\ label[t] \in {"Unsaved", "Saving", "Save failed"}

(* A save that failed is planned again without anyone typing. *)
AFailedSaveIsTriedAgain ==
  \A t \in Tabs : page[t] = "editor" /\ label[t] = "Save failed" => timer[t]

(* An editor that was left has its text stored, unless someone chose to leave without saving. *)
ALeftTextIsStored ==
  \A t \in Tabs : page[t] = "left" => stored[t] = text[t]
=============================================================================
