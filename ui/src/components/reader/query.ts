import type { ReaderCounts, Source } from "@/lib/types";

export type ReaderScope = "unread" | "all";

export type Narrow = { kind: "source"; sourceId: string } | { kind: "category"; category: string | null } | null;

export function itemsPath(opts: { scope: ReaderScope; narrow: Narrow; q: string; cursor?: string | null }): string {
  const params = new URLSearchParams();
  params.set("scope", opts.scope);
  if (opts.narrow?.kind === "source") params.set("sourceId", opts.narrow.sourceId);
  if (opts.narrow?.kind === "category") params.set("category", opts.narrow.category ?? "");
  const q = opts.q.trim();
  if (q) params.set("q", q);
  if (opts.cursor) params.set("cursor", opts.cursor);
  return `/api/reader/items?${params.toString()}`;
}

export function sameNarrow(a: Narrow, b: Narrow): boolean {
  if (a === null || b === null) return a === b;
  if (a.kind === "source" && b.kind === "source") return a.sourceId === b.sourceId;
  if (a.kind === "category" && b.kind === "category") return a.category === b.category;
  return false;
}

export function categoryOf(source: Pick<Source, "category">): string | null {
  const c = source.category?.trim();
  return c ? c : null;
}

export interface SourceGroup {
  category: string | null;
  sources: Source[];
}

export function groupSources(sources: Source[]): SourceGroup[] {
  const byCategory = new Map<string | null, Source[]>();
  for (const source of sources) {
    const key = categoryOf(source);
    const list = byCategory.get(key) ?? [];
    list.push(source);
    byCategory.set(key, list);
  }
  const byName = (a: Source, b: Source) => a.name.localeCompare(b.name);
  const named = [...byCategory.entries()]
    .filter((entry): entry is [string, Source[]] => entry[0] !== null)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([category, sources]) => ({ category, sources: sources.sort(byName) }));
  const loose = byCategory.get(null);
  return loose ? [...named, { category: null, sources: loose.sort(byName) }] : named;
}

export function unreadIn(counts: ReaderCounts, narrow: Narrow, sources: Source[]): number {
  if (narrow === null) return counts.unread;
  if (narrow.kind === "source") return counts.unreadBySource[narrow.sourceId] ?? 0;
  return sources
    .filter((s) => categoryOf(s) === narrow.category)
    .reduce((sum, s) => sum + (counts.unreadBySource[s.id] ?? 0), 0);
}

export function adjustUnread(counts: ReaderCounts, sourceId: string, delta: number): ReaderCounts {
  return {
    ...counts,
    unread: Math.max(0, counts.unread + delta),
    unreadBySource: {
      ...counts.unreadBySource,
      [sourceId]: Math.max(0, (counts.unreadBySource[sourceId] ?? 0) + delta),
    },
  };
}
