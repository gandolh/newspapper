import { useState, useEffect, useCallback, useMemo } from "react";
import {
  Button,
  Icon,
  Input,
  Toggle,
  Mark,
  Skeleton,
  EmptyState,
  LoadError,
  Modal,
  PageHeader,
  useToast,
  ConfirmDialog,
} from "../../ui";
import { api, ApiError, sse } from "@/lib/api";
import type { Source } from "@/lib/types";
import { formatDate } from "../format";
import { cn } from "../../../lib/cn";
import { CLIPPING } from "./clippingLooks";
import { SOURCE_ID, sourceIdFor } from "./sourceId";

interface PingResult {
  ok: boolean;
  itemCount?: number;
  error?: string;
  latencyMs?: number;
}

type PingState = { loading: boolean; result?: PingResult };
type PingMap = Record<string, PingState>;

function isValidUrl(s: string): boolean {
  try {
    new URL(s);
    return true;
  } catch {
    return false;
  }
}

function truncateUrl(url: string, max = 55): string {
  return url.length > max ? url.slice(0, max) + "…" : url;
}

function PingMark({ state }: { state: PingState }) {
  if (state.loading) {
    return <Mark>Pinging…</Mark>;
  }
  if (!state.result) return null;

  const { ok, itemCount, latencyMs, error } = state.result;
  if (ok) {
    const label = ["ok", itemCount != null ? `${itemCount} items` : null, latencyMs != null ? `${latencyMs}ms` : null]
      .filter(Boolean)
      .join(" · ");
    return <Mark tone="ink">{label}</Mark>;
  }
  return (
    <span title={error ?? "No error text came back"}>
      <Mark tone="rubylith">error{error && <Icon name="info" />}</Mark>
    </span>
  );
}

function RefreshMark({ source }: { source: Source }) {
  if (source.lastError) {
    return (
      <span title={source.lastError}>
        <Mark tone="rubylith">failing</Mark>
      </span>
    );
  }
  if (source.lastFetchedAt) {
    return <Mark>fetched {formatDate(source.lastFetchedAt)}</Mark>;
  }
  return <span className="text-label whitespace-nowrap text-graphite-soft">not fetched yet</span>;
}

function SourceStatus({ source, ping, fetching }: { source: Source; ping?: PingState; fetching: boolean }) {
  if (fetching) return <Mark>fetching…</Mark>;
  return ping ? <PingMark state={ping} /> : <RefreshMark source={source} />;
}

function CopyableUrl({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);

  function handleCopy() {
    void navigator.clipboard.writeText(url).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  }

  return (
    <span className="inline-flex items-center gap-hair">
      <span
        className="cursor-pointer font-galley text-label text-graphite-soft"
        title={`Copy ${url}`}
        onClick={handleCopy}
      >
        {truncateUrl(url)}
      </span>
      {copied && <span className="text-label text-graphite">copied</span>}
    </span>
  );
}

interface SourceFormModalProps {
  open: boolean;
  source: Source | null;
  categories: string[];
  onClose: () => void;
  onSaved: (sources: Source[], toFetch: string | null) => void;
}

function SourceFormModal({ open, source, categories, onClose, onSaved }: SourceFormModalProps) {
  const isEdit = source !== null;
  const { addToast } = useToast();

  const [name, setName] = useState(source?.name ?? "");
  const [rss, setRss] = useState(source?.rss ?? "");
  const [typedId, setTypedId] = useState<string | null>(null);
  const [enabled, setEnabled] = useState(source?.enabled ?? true);
  const [category, setCategory] = useState(source?.category ?? "");
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const id = source?.id ?? typedId ?? sourceIdFor(name, rss);

  function handleNameChange(next: string) {
    setName(next);
    setTypedId(null);
  }

  function validate(): boolean {
    const errs: Record<string, string> = {};
    if (!name.trim()) errs.name = "Name is required";
    if (!rss.trim()) {
      errs.rss = "RSS URL is required";
    } else if (!isValidUrl(rss.trim())) {
      errs.rss = "Must be a valid URL (include https://)";
    }
    if (!isEdit) {
      if (!id.trim()) errs.id = "ID is required";
      else if (!SOURCE_ID.test(id.trim())) errs.id = "Lower case letters, digits and dashes";
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validate()) return;

    setLoading(true);
    try {
      let result: Source[];
      let toFetch: string | null;
      if (isEdit) {
        toFetch = rss.trim() === source.rss ? null : source.id;
        result = await api<Source[]>(`/api/sources/${encodeURIComponent(source.id)}`, {
          method: "PUT",
          json: { name: name.trim(), rss: rss.trim(), enabled, category: category.trim() || null },
        });
        addToast(`"${name}" updated`, "success");
      } else {
        toFetch = id.trim();
        result = await api<Source[]>("/api/sources", {
          method: "POST",
          json: {
            id: id.trim(),
            name: name.trim(),
            rss: rss.trim(),
            enabled,
            category: category.trim() || null,
          },
        });
        addToast(`"${name}" added`, "success");
      }
      onSaved(result, enabled ? toFetch : null);
      onClose();
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setErrors(
          err.message.startsWith("This feed is already")
            ? { rss: err.message }
            : { id: "A source with this ID already exists" },
        );
      } else {
        addToast((err as Error).message, "error");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? "Edit source" : "Add source"}
      width={520}
      dismissOnBackdrop={false}
    >
      <form onSubmit={(e) => void handleSubmit(e)} noValidate>
        <div className="flex flex-col gap-[16px]">
          <Input
            label="Name"
            placeholder="BBC News"
            value={name}
            onChange={(e) => handleNameChange(e.target.value)}
            error={errors.name}
            data-autofocus
          />
          <Input
            label="RSS URL"
            placeholder="https://feeds.bbci.co.uk/news/rss.xml"
            value={rss}
            onChange={(e) => setRss(e.target.value)}
            error={errors.rss}
            type="url"
          />
          <Input
            label="ID"
            placeholder="bbc-news"
            value={id}
            onChange={(e) => setTypedId(e.target.value)}
            error={errors.id}
            readOnly={isEdit}
            hint={isEdit ? "ID cannot be changed after creation" : "Auto-generated from name; must be unique"}
          />
          <Input
            label="Category"
            placeholder="News"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            list="source-categories"
            hint="Groups the feed in the Reader. Leave blank for Uncategorized."
          />
          <datalist id="source-categories">
            {categories.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
          <Toggle
            label="Enabled"
            checked={enabled}
            onCheckedChange={(c) => setEnabled(c)}
            hint="Disabled feeds are skipped by Refresh and by Search"
          />
        </div>
        <div className="mt-[24px] flex justify-end gap-[8px]">
          <Button type="button" variant="ghost" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button type="submit" loading={loading}>
            {isEdit ? "Save changes" : "Add source"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

const COLUMNS: Array<{ label: string; center: boolean }> = [
  { label: "Feed", center: false },
  { label: "Category", center: false },
  { label: "RSS URL", center: false },
  { label: "Enabled", center: true },
  { label: "Health", center: false },
  { label: "", center: true },
];

export function SourcesPanel() {
  const { addToast } = useToast();
  const [sources, setSources] = useState<Source[]>([]);
  const [loading, setLoading] = useState(true);
  const [failure, setFailure] = useState<string | null>(null);
  const [pings, setPings] = useState<PingMap>({});
  const [pingAllLoading, setPingAllLoading] = useState(false);
  const [fetching, setFetching] = useState<string[]>([]);

  const [modalOpen, setModalOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Source | null>(null);
  const [formKey, setFormKey] = useState(0);

  const [deleteTarget, setDeleteTarget] = useState<Source | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const loadSources = useCallback(async () => {
    try {
      const data = await api<Source[]>("/api/sources");
      setSources(data);
      setFailure(null);
    } catch (err) {
      setFailure((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSources();
  }, [loadSources]);

  function retry() {
    setLoading(true);
    void loadSources();
  }

  async function fetchNow(id: string) {
    setPings(({ [id]: _old, ...others }) => others);
    setFetching((ids) => [...ids, id]);
    try {
      await sse("/api/reader/refresh", { sourceId: id }, { onEvent: () => undefined });
    } catch (err) {
      addToast((err as Error).message, "error");
    }
    await loadSources();
    setFetching((ids) => ids.filter((other) => other !== id));
  }

  const categories = useMemo(
    () => [...new Set(sources.map((s) => s.category?.trim()).filter((c): c is string => !!c))].sort(),
    [sources],
  );

  async function handleToggle(source: Source, enabled: boolean) {
    setSources((prev) => prev.map((s) => (s.id === source.id ? { ...s, enabled } : s)));
    try {
      await api(`/api/sources/${encodeURIComponent(source.id)}`, {
        method: "PUT",
        json: { enabled },
      });
    } catch {
      setSources((prev) => prev.map((s) => (s.id === source.id ? { ...s, enabled: !enabled } : s)));
      addToast("Failed to update source", "error");
    }
  }

  async function handlePing(source: Source) {
    setPings((p) => ({ ...p, [source.id]: { loading: true } }));
    try {
      const result = await api<PingResult>(`/api/sources/${encodeURIComponent(source.id)}/ping`, {
        method: "POST",
      });
      setPings((p) => ({ ...p, [source.id]: { loading: false, result } }));
    } catch (err) {
      setPings((p) => ({
        ...p,
        [source.id]: {
          loading: false,
          result: { ok: false, error: (err as Error).message },
        },
      }));
    }
  }

  async function handlePingAll() {
    setPingAllLoading(true);
    await Promise.all(sources.map((s) => handlePing(s)));
    setPingAllLoading(false);
  }

  function handleAdd() {
    setEditTarget(null);
    setFormKey((k) => k + 1);
    setModalOpen(true);
  }

  function handleEdit(source: Source) {
    setEditTarget(source);
    setFormKey((k) => k + 1);
    setModalOpen(true);
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleteLoading(true);
    try {
      const result = await api<Source[]>(`/api/sources/${encodeURIComponent(deleteTarget.id)}`, {
        method: "DELETE",
      });
      setSources(result);
      setFailure(null);
      addToast(`"${deleteTarget.name}" deleted`, "success");
      setDeleteTarget(null);
    } catch (err) {
      addToast((err as Error).message, "error");
    } finally {
      setDeleteLoading(false);
    }
  }

  if (loading) {
    return (
      <div className={CLIPPING.loadingList}>
        <Skeleton height={78} />
        <Skeleton height={78} />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Sources"
        subtitle="The feeds the Reader follows and Search scans."
        actions={
          <>
            {sources.length > 0 && (
              <Button variant="secondary" size="sm" loading={pingAllLoading} onClick={() => void handlePingAll()}>
                Ping all
              </Button>
            )}
            <Button size="sm" onClick={handleAdd}>
              <Icon name="plus" />
              Add source
            </Button>
          </>
        }
      />

      {failure !== null && sources.length === 0 ? (
        <LoadError title="Your sources didn't load" reason={failure} onRetry={retry} />
      ) : sources.length === 0 ? (
        <EmptyState
          title="No sources yet"
          hint="Add your first RSS feed. The Reader stores what it publishes; Search reads it live."
          action={<Button onClick={handleAdd}>Add first feed</Button>}
        />
      ) : (
        <div className="border border-hairline">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-body">
              <thead>
                <tr className="border-b border-hairline bg-board">
                  {COLUMNS.map((col) => (
                    <th
                      key={col.label}
                      className={cn(
                        "px-snug py-[10px] text-left text-label leading-label font-semibold whitespace-nowrap text-graphite-soft",
                        col.center && "text-center",
                      )}
                    >
                      {col.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sources.map((source) => (
                  <tr key={source.id} className="not-last:border-b not-last:border-hairline">
                    <td className="px-snug py-[12px]">
                      <span className="text-body font-semibold">{source.name}</span>
                      <div className="mt-[2px] text-label leading-label text-graphite-soft">{source.id}</div>
                    </td>
                    <td className="px-snug py-[12px]">
                      {source.category ? (
                        <span className="text-label leading-label font-semibold text-graphite">{source.category}</span>
                      ) : (
                        <span className="text-label text-graphite-soft">Uncategorized</span>
                      )}
                    </td>
                    <td className="px-snug py-[12px]">
                      <CopyableUrl url={source.rss} />
                    </td>
                    <td className="px-snug py-[12px] text-center">
                      <Toggle
                        checked={source.enabled}
                        onCheckedChange={(c) => void handleToggle(source, c)}
                        aria-label={`Enable ${source.name}`}
                      />
                    </td>
                    <td className="px-snug py-[12px]">
                      <SourceStatus source={source} ping={pings[source.id]} fetching={fetching.includes(source.id)} />
                    </td>
                    <td className="px-snug py-[12px]">
                      <div className="flex justify-end gap-hair">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => void handlePing(source)}
                          disabled={pings[source.id]?.loading}
                          title="Ping this feed"
                        >
                          Ping
                        </Button>
                        <Button size="sm" variant="secondary" onClick={() => handleEdit(source)}>
                          Edit
                        </Button>
                        <Button size="sm" variant="danger" onClick={() => setDeleteTarget(source)}>
                          Delete
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <SourceFormModal
        key={formKey}
        open={modalOpen}
        source={editTarget}
        categories={categories}
        onClose={() => setModalOpen(false)}
        onSaved={(updated, toFetch) => {
          setSources(updated);
          setFailure(null);
          if (toFetch !== null) void fetchNow(toFetch);
        }}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
        title="Delete source?"
        message={`Delete "${deleteTarget?.name}"? This won't affect articles you already saved.`}
        confirmLabel="Delete"
        cancelLabel="Keep it"
        loading={deleteLoading}
      />
    </div>
  );
}
