import { useEffect, useRef, useState, type ReactNode } from "react";
import { api, ApiError, sse } from "@/lib/api";
import type { Article, FeedItem, FeedItemPage, FeedItemSummary, ReaderCounts, Source } from "@/lib/types";
import { BoardTitle, Button, ConfirmDialog, DocBar, EmptyState, Icon, ToastProvider, useToast } from "../ui";
import { BackControl } from "./BackControl";
import { ItemList } from "./ItemList";
import { KeyLegend } from "./KeyLegend";
import { Rail, type ReaderView, type RefreshState, type SourceProgress } from "./Rail";
import { ReadingPane, type NoteDraft } from "./ReadingPane";
import { attributedQuote, titleAndLink } from "./format";
import { useReaderKeys, type ReaderKeyAction } from "./keys";
import { markAllRead } from "./markAllRead";
import { adjustUnread, itemsPath, unreadIn, type Narrow, type ReaderScope } from "./query";
import { LibraryPanel } from "./views/LibraryPanel";
import { SearchPanel } from "./views/SearchPanel";
import { SourcesPanel } from "./views/SourcesPanel";
import { cn } from "../../lib/cn";

type Stage = "rail" | "list" | "article";

interface ListState {
  key: string;
  scope: ReaderScope;
  narrow: Narrow;
  q: string;
  items: FeedItemSummary[];
  nextCursor: string | null;
  error: string | null;
  loadedAt: number;
}

const FILTER_ID = "reader-filter";
const FILTER_DEBOUNCE_MS = 300;
const NARROW_QUERY = "(max-width: 1099px)";

function selectionKey(scope: ReaderScope, narrow: Narrow, q: string): string {
  return JSON.stringify([scope, narrow, q]);
}

function messageOf(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

function atNarrow(): boolean {
  return typeof window !== "undefined" && !!window.matchMedia?.(NARROW_QUERY).matches;
}

function ReaderPage() {
  const { addToast } = useToast();

  const [view, setView] = useState<ReaderView>("read");
  const [stage, setStage] = useState<Stage>("list");
  const [scope, setScope] = useState<ReaderScope>("unread");
  const [narrow, setNarrow] = useState<Narrow>(null);
  const [filterInput, setFilterInput] = useState("");
  const [q, setQ] = useState("");

  const [listEpoch, setListEpoch] = useState(0);
  const [list, setList] = useState<ListState | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);

  const [railEpoch, setRailEpoch] = useState(0);
  const [sources, setSources] = useState<Source[] | null>(null);
  const [counts, setCounts] = useState<ReaderCounts | null>(null);
  const [railFailed, setRailFailed] = useState(false);

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [item, setItem] = useState<FeedItem | null>(null);
  const [itemError, setItemError] = useState<string | null>(null);
  const [note, setNote] = useState<NoteDraft | null>(null);

  const [refresh, setRefresh] = useState<RefreshState | null>(null);
  const [confirmMarkAll, setConfirmMarkAll] = useState(false);
  const [marking, setMarking] = useState(false);
  const [legendOpen, setLegendOpen] = useState(false);

  const openSeq = useRef(0);
  const refreshAbort = useRef<AbortController | null>(null);

  useEffect(() => {
    const handle = window.setTimeout(() => setQ(filterInput.trim()), FILTER_DEBOUNCE_MS);
    return () => window.clearTimeout(handle);
  }, [filterInput]);

  const key = selectionKey(scope, narrow, q);

  useEffect(() => {
    let live = true;
    const settle = (page: FeedItemPage | null, error: string | null) => {
      if (!live) return;
      setList({
        key: selectionKey(scope, narrow, q),
        scope,
        narrow,
        q,
        items: page?.items ?? [],
        nextCursor: page?.nextCursor ?? null,
        error,
        loadedAt: Date.now(),
      });
    };
    api<FeedItemPage>(itemsPath({ scope, narrow, q })).then(
      (page) => settle(page, null),
      (err: unknown) => settle(null, messageOf(err)),
    );
    return () => {
      live = false;
    };
  }, [scope, narrow, q, listEpoch]);

  useEffect(() => {
    let live = true;
    Promise.all([api<Source[]>("/api/sources"), api<ReaderCounts>("/api/reader/counts")]).then(
      ([nextSources, nextCounts]) => {
        if (!live) return;
        setSources(nextSources);
        setCounts(nextCounts);
        setRailFailed(false);
      },
      () => {
        if (live) setRailFailed(true);
      },
    );
    return () => {
      live = false;
    };
  }, [railEpoch]);

  useEffect(() => {
    const aborts = refreshAbort;
    return () => aborts.current?.abort();
  }, []);

  const listLoading = list === null || list.key !== key;
  const rows = list && !listLoading ? list.items : [];
  const selectedRow = rows.find((r) => r.id === selectedId) ?? null;
  const shown = item ?? selectedRow;

  function select(nextScope: ReaderScope | null, nextNarrow: Narrow) {
    if (view !== "read") setRailEpoch((e) => e + 1);
    setView("read");
    if (nextScope) setScope(nextScope);
    setNarrow(nextNarrow);
    setListEpoch((e) => e + 1);
    setStage("list");
    if (atNarrow()) window.scrollTo({ top: 0 });
  }

  function selectView(next: ReaderView) {
    setView(next);
    setStage("list");
    if (atNarrow()) window.scrollTo({ top: 0 });
  }

  function patchRow(id: number, patch: Partial<FeedItemSummary>) {
    setList((l) => l && { ...l, items: l.items.map((r) => (r.id === id ? { ...r, ...patch } : r)) });
  }

  function markSaved(id: number, articleId: number) {
    setItem((it) => (it && it.id === id ? { ...it, saved: true, articleId } : it));
    patchRow(id, { saved: true });
  }

  async function setRead(target: Pick<FeedItemSummary, "id" | "sourceId" | "read">, read: boolean) {
    if (target.read === read) return;
    await api(`/api/reader/items/${target.id}`, { method: "PATCH", json: { read } });
    const readAt = new Date().toISOString();
    patchRow(target.id, { read });
    setItem((it) => (it && it.id === target.id ? { ...it, read, readAt: read ? (it.readAt ?? readAt) : null } : it));
    setCounts((c) => c && adjustUnread(c, target.sourceId, read ? -1 : 1));
  }

  async function openItem(id: number) {
    const seq = ++openSeq.current;
    const row = rows.find((r) => r.id === id) ?? null;
    setSelectedId(id);
    setItem(null);
    setItemError(null);
    setNote(null);
    setStage("article");
    if (atNarrow()) window.scrollTo({ top: 0 });

    const marked: Promise<boolean> =
      row && !row.read
        ? setRead(row, true).then(
            () => true,
            (err: unknown) => {
              addToast(messageOf(err), "error");
              return false;
            },
          )
        : Promise.resolve(false);

    try {
      const full = await api<FeedItem>(`/api/reader/items/${id}`);
      const read = (await marked) || full.read;
      if (seq !== openSeq.current) return;
      setItem({ ...full, read, readAt: read ? (full.readAt ?? new Date().toISOString()) : null });
      if (!row && !full.read) await setRead(full, true);
    } catch (err) {
      if (seq === openSeq.current) setItemError(messageOf(err));
    }
  }

  function step(delta: 1 | -1) {
    const first = rows[0];
    if (!first) return;
    const index = rows.findIndex((r) => r.id === selectedId);
    if (index === -1) {
      void openItem(first.id);
      return;
    }
    const next = index + delta;
    if (next < 0) return;
    const target = rows[next];
    if (!target) {
      if (list?.nextCursor && !loadingMore) void loadMore();
      return;
    }
    void openItem(target.id);
  }

  async function loadMore() {
    if (!list?.nextCursor || loadingMore) return;
    const from = list;
    setLoadingMore(true);
    try {
      const page = await api<FeedItemPage>(
        itemsPath({ scope: from.scope, narrow: from.narrow, q: from.q, cursor: from.nextCursor }),
      );
      setList((l) =>
        l && l.key === from.key ? { ...l, items: [...l.items, ...page.items], nextCursor: page.nextCursor } : l,
      );
    } catch (err) {
      addToast(messageOf(err), "error");
    } finally {
      setLoadingMore(false);
    }
  }

  async function toggleRead() {
    if (!shown) return;
    try {
      await setRead(shown, !shown.read);
    } catch (err) {
      addToast(messageOf(err), "error");
    }
  }

  async function startSave() {
    if (!item) return;
    const target = item;
    const seq = openSeq.current;
    let articleId = target.saved ? target.articleId : null;
    setNote({ mode: articleId === null ? "save" : "edit", text: "", loading: true, busy: false });
    if (articleId === null) {
      const fresh = await api<FeedItem>(`/api/reader/items/${target.id}`).catch(() => null);
      if (seq !== openSeq.current) return;
      if (!fresh?.saved || fresh.articleId === null) {
        setNote((n) => (n?.loading ? { mode: "save", text: "", loading: false, busy: false } : n));
        return;
      }
      articleId = fresh.articleId;
      markSaved(target.id, articleId);
      setNote((n) => (n?.loading ? { ...n, mode: "edit" } : n));
    }
    try {
      const article = await api<Article>(`/api/articles/${articleId}`);
      if (seq !== openSeq.current) return;
      setNote((n) => (n?.loading ? { mode: "edit", text: article.note, loading: false, busy: false } : n));
    } catch (err) {
      if (seq !== openSeq.current) return;
      if (err instanceof ApiError && err.status === 404) {
        setItem((it) => (it && it.id === target.id ? { ...it, saved: false, articleId: null } : it));
        patchRow(target.id, { saved: false });
        setNote((n) => (n?.loading ? { mode: "save", text: "", loading: false, busy: false } : n));
        return;
      }
      setNote((n) => (n?.loading ? null : n));
      addToast(messageOf(err), "error");
    }
  }

  async function submitNote() {
    if (!note || !item || note.busy || note.loading) return;
    const target = item;
    const seq = openSeq.current;
    const text = note.text.trim();
    setNote({ ...note, busy: true });
    try {
      if (note.mode === "save" || target.articleId === null) {
        const article = await api<Article>(`/api/reader/items/${target.id}/save`, {
          method: "POST",
          json: text ? { note: text } : {},
        });
        if (text && article.note && article.note !== text) {
          markSaved(target.id, article.id);
          const both = `${article.note}\n\n${text}`;
          if (seq !== openSeq.current) {
            const kept = await api<Article>(`/api/articles/${article.id}`, {
              method: "PATCH",
              json: { note: both },
            }).then(
              () => true,
              () => false,
            );
            if (kept) addToast("This was already in your library, with a note. Yours is under it.", "info");
            else addToast("This was already in your library, with a note. Yours wasn't added.", "error");
            return;
          }
          setNote({ mode: "edit", text: both, loading: false, busy: false });
          addToast("This was already in your library, with a note. Yours is under it.", "info");
          return;
        }
        if (text && article.note !== text) {
          await api<Article>(`/api/articles/${article.id}`, {
            method: "PATCH",
            json: { note: text },
          });
        }
        markSaved(target.id, article.id);
        addToast(text ? "Saved to library, with the note" : "Saved to library", "success");
      } else {
        await api<Article>(`/api/articles/${target.articleId}`, {
          method: "PATCH",
          json: { note: text },
        });
        addToast(text ? "Note saved" : "Note cleared", "success");
      }
      if (seq === openSeq.current) setNote(null);
    } catch (err) {
      setNote((n) => n && { ...n, busy: false });
      addToast(messageOf(err), "error");
    }
  }

  async function copy(text: string, done: string) {
    try {
      await navigator.clipboard.writeText(text);
      addToast(done, "success");
    } catch {
      addToast("The browser refused clipboard access", "error");
    }
  }

  function copyLink() {
    if (shown) void copy(titleAndLink(shown.title, shown.url), "Copied the title and link");
  }

  function copyQuote(passage: string) {
    if (shown && passage) void copy(attributedQuote(passage, shown), "Copied the quote");
  }

  async function runRefresh() {
    if (refresh || refreshAbort.current) return;
    const controller = new AbortController();
    refreshAbort.current = controller;
    setRefresh({ progress: {}, total: sources?.filter((s) => s.enabled).length ?? 0 });

    const outcome: {
      done: { newCount: number; errors: Array<{ sourceId: string; error: string }> } | null;
      failure: string | null;
    } = { done: null, failure: null };

    try {
      await sse(
        "/api/reader/refresh",
        {},
        {
          signal: controller.signal,
          onEvent: (event, data) => {
            if (event === "progress") {
              const p = data as SourceProgress & { sourceId: string };
              setRefresh(
                (r) =>
                  r && {
                    ...r,
                    progress: {
                      ...r.progress,
                      [p.sourceId]: { status: p.status, count: p.count, error: p.error },
                    },
                  },
              );
            } else if (event === "done") {
              outcome.done = data as NonNullable<typeof outcome.done>;
            } else if (event === "error") {
              outcome.failure = (data as { message?: string } | null)?.message ?? "Refresh failed";
            }
          },
        },
      );
    } catch (err) {
      outcome.failure ??= messageOf(err);
    } finally {
      refreshAbort.current = null;
    }
    if (controller.signal.aborted) return;

    setRefresh(null);
    setRailEpoch((e) => e + 1);
    setListEpoch((e) => e + 1);
    if (outcome.failure) {
      addToast(outcome.failure, "error");
    } else if (outcome.done) {
      const { newCount, errors } = outcome.done;
      addToast(
        errors.length
          ? `${plural(newCount, "new item")} · ${plural(errors.length, "feed")} failed`
          : `${plural(newCount, "new item")}`,
        errors.length ? "error" : "success",
      );
    }
  }

  const filterActive = !!list?.q;
  const unreadHere = counts && sources ? unreadIn(counts, narrow, sources) : 0;
  const canMarkAllRead =
    !listLoading &&
    rows.length > 0 &&
    (filterActive ? rows.some((r) => !r.read) : unreadHere > 0 || rows.some((r) => !r.read));

  async function confirmMarkAllRead() {
    if (!list || listLoading) return;
    const from = list;
    setMarking(true);
    try {
      const result = await markAllRead(from.items, from.q, from.narrow, (path, init) => api(path, init));
      setList((l) =>
        l && l.key === from.key
          ? { ...l, items: l.items.map((r) => (result.isNowRead(r) ? { ...r, read: true } : r)) }
          : l,
      );
      setItem((it) => (it && result.isNowRead(it) ? { ...it, read: true } : it));
      setConfirmMarkAll(false);
      addToast(`Marked ${plural(result.marked, "item")} read`, "success");
    } catch (err) {
      addToast(messageOf(err), "error");
      setListEpoch((e) => e + 1);
    } finally {
      setMarking(false);
      setRailEpoch((e) => e + 1);
    }
  }

  function focusFilter() {
    setStage("list");
    window.requestAnimationFrame(() => document.getElementById(FILTER_ID)?.focus());
  }

  function onKey(action: ReaderKeyAction, event: KeyboardEvent) {
    event.preventDefault();
    switch (action) {
      case "next":
        return step(1);
      case "previous":
        return step(-1);
      case "toggleRead":
        return void toggleRead();
      case "save":
        return void startSave();
      case "openOriginal":
        if (shown) window.open(shown.url, "_blank", "noopener,noreferrer");
        return;
      case "copyLink":
        return copyLink();
      case "refresh":
        return void runRefresh();
      case "focusFilter":
        return focusFilter();
      case "markAllRead":
        if (canMarkAllRead) setConfirmMarkAll(true);
        return;
      case "legend":
        setLegendOpen(true);
        return;
    }
  }

  useReaderKeys(view === "read" && !legendOpen && !confirmMarkAll, onKey);

  const narrowedSource = narrow?.kind === "source" ? (sources?.find((s) => s.id === narrow.sourceId) ?? null) : null;
  const heading =
    narrow === null
      ? scope === "unread"
        ? "Unread"
        : "All items"
      : narrow.kind === "source"
        ? (narrowedSource?.name ?? narrow.sourceId)
        : (narrow.category ?? "Uncategorized");

  function emptyList(): ReactNode {
    if (list?.q) {
      return (
        <EmptyState
          title="Nothing matches"
          hint={`No ${scope === "unread" ? "unread " : ""}item in ${heading} has "${list.q}" in its title or text. Comma-separated terms: any one matches.`}
        />
      );
    }
    if (scope === "unread") {
      return (
        <EmptyState
          title="All caught up"
          hint={`Nothing unread in ${heading}.`}
          action={
            <Button size="sm" variant="secondary" onClick={() => select("all", narrow)}>
              Show all
            </Button>
          }
        />
      );
    }
    return (
      <EmptyState
        title="Nothing fetched yet"
        hint="Refresh fetches every enabled feed now. The server also refreshes on its own."
        action={
          <Button size="sm" loading={refresh !== null} onClick={() => void runRefresh()}>
            Refresh
          </Button>
        }
      />
    );
  }

  const noSources = sources !== null && sources.length === 0;
  const viewLabel = { read: "Reader", search: "Search", library: "Library", sources: "Sources" }[view];

  return (
    <>
      <DocBar className="phone:flex-row phone:items-center">
        <BoardTitle className="flex-1">Reader</BoardTitle>
        <Button variant="secondary" loading={refresh !== null} onClick={() => void runRefresh()}>
          <Icon name="refresh" />
          Refresh
        </Button>
      </DocBar>

      <div
        className={cn(
          "group/reader grid min-h-0 flex-1 grid-cols-[264px_360px_minmax(0,1fr)] grid-rows-[minmax(0,1fr)] gap-column px-gutter py-card",
          "reader-narrow:block reader-narrow:min-h-0 reader-narrow:px-card reader-narrow:pt-0 reader-narrow:pb-[40px]",
        )}
        data-stage={stage}
      >
        <aside className={cn(PANE, "reader-narrow:not-group-data-[stage=rail]/reader:hidden")}>
          <Rail
            view={view}
            scope={scope}
            narrow={narrow}
            sources={sources}
            counts={counts}
            failed={railFailed}
            refresh={refresh}
            onRetry={() => setRailEpoch((e) => e + 1)}
            onSelect={select}
            onView={selectView}
            onLegend={() => setLegendOpen(true)}
          />
        </aside>

        {view !== "read" ? (
          <section className={VIEW} aria-label={viewLabel}>
            <BackControl label="Feeds" onClick={() => setStage("rail")} />
            {view === "search" && <SearchPanel />}
            {view === "library" && <LibraryPanel />}
            {view === "sources" && <SourcesPanel />}
          </section>
        ) : noSources ? (
          <section className={VIEW} aria-label="No feeds">
            <BackControl label="Feeds" onClick={() => setStage("rail")} />
            <EmptyState
              title="No feeds yet"
              hint="The Reader stores what your RSS feeds publish. Add one under Sources, then Refresh."
              action={<Button onClick={() => selectView("sources")}>Add a source</Button>}
            />
          </section>
        ) : (
          <>
            <section className={cn(PANE, "reader-narrow:not-group-data-[stage=list]/reader:hidden")} aria-label="Items">
              <ItemList
                heading={heading}
                scope={scope}
                onScopeChange={(s) => select(s, narrow)}
                filterId={FILTER_ID}
                filterInput={filterInput}
                onFilterChange={setFilterInput}
                rows={rows}
                loading={listLoading}
                error={list && !listLoading ? list.error : null}
                onRetry={() => setListEpoch((e) => e + 1)}
                nextCursor={list && !listLoading ? list.nextCursor : null}
                loadingMore={loadingMore}
                onLoadMore={() => void loadMore()}
                selectedId={selectedId}
                onOpen={(id) => void openItem(id)}
                now={list?.loadedAt ?? 0}
                canMarkAllRead={canMarkAllRead}
                onMarkAllRead={() => setConfirmMarkAll(true)}
                failing={narrowedSource?.lastError ? narrowedSource : null}
                empty={emptyList()}
                onBack={() => setStage("rail")}
              />
            </section>
            <section
              className={cn(PANE, "reader-narrow:not-group-data-[stage=article]/reader:hidden")}
              aria-label="Reading pane"
            >
              <ReadingPane
                summary={shown}
                item={item}
                error={itemError}
                note={note}
                onSave={() => void startSave()}
                onNoteChange={(text) => setNote((n) => n && { ...n, text })}
                onNoteSubmit={() => void submitNote()}
                onNoteCancel={() => setNote(null)}
                onToggleRead={() => void toggleRead()}
                onCopyLink={copyLink}
                onCopyQuote={copyQuote}
                onRetry={() => selectedId !== null && void openItem(selectedId)}
                onBack={() => setStage("list")}
              />
            </section>
          </>
        )}

        <ConfirmDialog
          open={confirmMarkAll}
          onClose={() => setConfirmMarkAll(false)}
          onConfirm={() => void confirmMarkAllRead()}
          title="Mark all read?"
          message={
            filterActive
              ? `Mark the ${plural(rows.filter((r) => !r.read).length, "loaded item")} matching "${list?.q}" as read? Items the filter hid stay as they are.`
              : `Mark everything unread in ${heading}, up to the newest item loaded, as read? Items that arrive after this list loaded stay unread.`
          }
          confirmLabel="Mark read"
          cancelLabel="Keep them"
          variant="primary"
          loading={marking}
        />

        <KeyLegend open={legendOpen} onClose={() => setLegendOpen(false)} />
      </div>
    </>
  );
}

const PANE = "min-h-0 min-w-0 overflow-y-auto bg-paper shadow-waxed reader-narrow:overflow-visible";
const VIEW = cn(
  PANE,
  "col-[2/-1] flex flex-col gap-snug p-card reader-narrow:p-snug reader-narrow:group-data-[stage=rail]/reader:hidden",
);

export function ReaderIsland() {
  return (
    <ToastProvider>
      <ReaderPage />
    </ToastProvider>
  );
}
