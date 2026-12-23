import { useCallback, useEffect, useRef, useState } from "react";

const STEP = 100;

type AskRows<Row> = (limit: number, signal: AbortSignal) => Promise<Row[]>;

interface LongListOptions<Row> {
  ask: AskRows<Row> | null;
  first?: number;
  wait?: number;
  onRowsKept?: (reason: string) => void;
}

interface Answer<Row> {
  rows: Row[];
  length: number;
  more: boolean;
}

export function useLongList<Row>({ ask, first = STEP, wait = 0, onRowsKept }: LongListOptions<Row>) {
  const [answer, setAnswer] = useState<Answer<Row> | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState<"question" | "more" | null>("question");
  const shown = answer?.rows.length ?? 0;
  const latest = useRef({ ask, onRowsKept, shown });
  const wanted = useRef(first);
  const pending = useRef<AbortController | null>(null);

  useEffect(() => {
    latest.current = { ask, onRowsKept, shown };
  });

  const request = useCallback(async (length: number) => {
    const question = latest.current.ask;
    if (!question) return;
    pending.current?.abort();
    const mine = new AbortController();
    pending.current = mine;
    wanted.current = length;
    try {
      const rows = await question(length + 1, mine.signal);
      if (mine.signal.aborted) return;
      setAnswer({ rows: rows.slice(0, length), length, more: rows.length > length });
      setFailure(null);
    } catch (err) {
      if (mine.signal.aborted) return;
      const reason = err instanceof Error ? err.message : String(err);
      setFailure(reason);
      if (latest.current.shown > 0) latest.current.onRowsKept?.(reason);
    }
    pending.current = null;
    setBusy(null);
  }, []);

  useEffect(() => {
    if (!ask) return undefined;
    wanted.current = first;
    const timer = setTimeout(() => {
      setBusy("question");
      void request(first);
    }, wait);
    return () => {
      clearTimeout(timer);
      pending.current?.abort();
    };
  }, [ask, first, wait, request]);

  const reload = useCallback(() => request(wanted.current), [request]);

  function loadMore() {
    if (!answer || busy === "more") return;
    setBusy("more");
    void request(answer.length + STEP);
  }

  function retry() {
    setAnswer(null);
    setBusy("question");
    void reload();
  }

  function change(update: (rows: Row[]) => Row[]) {
    setAnswer((a) => a && { ...a, rows: update(a.rows) });
    if (pending.current) void reload();
  }

  return {
    rows: answer?.rows ?? null,
    asking: busy === "question",
    failure,
    reload,
    retry,
    change,
    end: {
      count: shown,
      more: answer?.more ?? false,
      grown: answer !== null && answer.length > first,
      loading: busy === "more",
      onLoadMore: loadMore,
    },
  };
}
