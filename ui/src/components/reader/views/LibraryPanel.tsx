import { useState, useEffect, useCallback, useRef } from "react";
import { api } from "@/lib/api";
import type { Article, ArticleSummary, Source } from "@/lib/types";
import {
  Button,
  Card,
  Input,
  Select,
  Mark,
  Skeleton,
  EmptyState,
  LoadError,
  PageHeader,
  Textarea,
  useToast,
  ConfirmDialog,
} from "../../ui";
import { excerpt, formatDate } from "../format";
import { CLIPPING } from "./clippingLooks";

export function LibraryPanel() {
  const { addToast } = useToast();
  const [articles, setArticles] = useState<ArticleSummary[]>([]);
  const [sources, setSources] = useState<Source[]>([]);
  const [sourceFilter, setSourceFilter] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<ArticleSummary | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [editing, setEditing] = useState<{ id: number; text: string } | null>(null);
  const [savingNote, setSavingNote] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const shownRef = useRef(0);
  const requestRef = useRef(0);

  useEffect(() => {
    shownRef.current = articles.length;
  }, [articles]);

  const load = useCallback(async () => {
    const request = ++requestRef.current;
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (sourceFilter) params.set("sourceId", sourceFilter);
      if (search.trim()) params.set("search", search.trim());
      const data = await api<ArticleSummary[]>(`/api/articles?${params.toString()}`);
      if (request !== requestRef.current) return;
      setArticles(data);
      setFailure(null);
    } catch (err) {
      if (request !== requestRef.current) return;
      setFailure((err as Error).message);
      if (shownRef.current > 0) addToast("Failed to load the library", "error");
    }
    setLoading(false);
  }, [sourceFilter, search, addToast]);

  useEffect(() => {
    api<Source[]>("/api/sources")
      .then(setSources)
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleteLoading(true);
    try {
      await api(`/api/articles/${deleteTarget.id}`, { method: "DELETE" });
      setArticles((prev) => prev.filter((a) => a.id !== deleteTarget.id));
      addToast("Deleted", "success");
      setDeleteTarget(null);
    } catch (err) {
      addToast((err as Error).message, "error");
    } finally {
      setDeleteLoading(false);
    }
  }

  async function handleSaveNote(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setSavingNote(true);
    try {
      const updated = await api<Article>(`/api/articles/${editing.id}`, {
        method: "PATCH",
        json: { note: editing.text.trim() },
      });
      setArticles((prev) => prev.map((a) => (a.id === updated.id ? { ...a, note: updated.note } : a)));
      setEditing(null);
      addToast(updated.note ? "Note saved" : "Note cleared", "success");
    } catch (err) {
      addToast((err as Error).message, "error");
    } finally {
      setSavingNote(false);
    }
  }

  const sourceOptions = [{ value: "", label: "All sources" }, ...sources.map((s) => ({ value: s.id, label: s.name }))];

  return (
    <div className={CLIPPING.panel}>
      <PageHeader title="Library" subtitle="What you saved to write from, and why you kept it." />

      <div className="flex items-start gap-half *:first:flex-1">
        <Input
          placeholder="Search saved articles…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search saved articles"
        />
        <Select options={sourceOptions} value={sourceFilter} onValueChange={setSourceFilter} />
      </div>

      {loading ? (
        <div className={CLIPPING.loadingList}>
          <Skeleton height={78} />
          <Skeleton height={78} />
          <Skeleton height={78} />
        </div>
      ) : failure !== null && articles.length === 0 ? (
        <LoadError title="The library didn't load" reason={failure} onRetry={() => void load()} />
      ) : articles.length === 0 ? (
        <EmptyState
          title="Nothing saved yet"
          hint="Save an item from the Reader, or a Search result, to start building your library."
        />
      ) : (
        <div className={CLIPPING.resultList}>
          {articles.map((article) => (
            <Card key={article.id} padding="sm" className={CLIPPING.resultCard}>
              <div className={CLIPPING.resultMeta}>
                <Mark>{article.sourceName || "Manual"}</Mark>
                <span className={CLIPPING.metaText}>{formatDate(article.publishedAt)}</span>
                {article.url && (
                  <a
                    href={article.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={CLIPPING.externalLink}
                    aria-label="Open the original"
                  >
                    ↗
                  </a>
                )}
              </div>
              <div className={CLIPPING.resultTitle}>{article.title}</div>
              {article.excerpt && <p className={CLIPPING.resultExcerpt}>{excerpt(article.excerpt)}</p>}

              {editing?.id === article.id ? (
                <form className={CLIPPING.noteForm} onSubmit={(e) => void handleSaveNote(e)}>
                  <Textarea
                    id={`note-${article.id}`}
                    label="Note"
                    placeholder="Why this is worth writing from"
                    hint="Ctrl+Enter saves · Esc cancels. An empty note clears it."
                    value={editing.text}
                    autoFocus
                    rows={2}
                    onChange={(e) => setEditing({ id: article.id, text: e.target.value })}
                    onKeyDown={(e) => {
                      if (e.key === "Escape") setEditing(null);
                      if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                        e.preventDefault();
                        e.currentTarget.form?.requestSubmit();
                      }
                    }}
                  />
                  <div className={CLIPPING.resultActions}>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setEditing(null)}
                      disabled={savingNote}
                    >
                      Cancel
                    </Button>
                    <Button type="submit" size="sm" loading={savingNote}>
                      Save note
                    </Button>
                  </div>
                </form>
              ) : (
                <>
                  {article.note && (
                    <p className="flex flex-col gap-[2px] border-l-2 border-graphite pl-snug text-body leading-body whitespace-pre-wrap text-graphite">
                      <span className="text-label leading-label font-semibold text-graphite-soft">Note</span>
                      {article.note}
                    </p>
                  )}
                  <div className={CLIPPING.resultActions}>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setEditing({ id: article.id, text: article.note })}
                    >
                      {article.note ? "Edit note" : "Add note"}
                    </Button>
                    <Button size="sm" variant="danger" onClick={() => setDeleteTarget(article)}>
                      Delete
                    </Button>
                  </div>
                </>
              )}
            </Card>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
        title="Delete article?"
        message={`Delete "${deleteTarget?.title}" from the library? This can't be undone.`}
        confirmLabel="Delete"
        cancelLabel="Keep it"
        loading={deleteLoading}
      />
    </div>
  );
}
