import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { WzdDiagnostic } from "@newspapper/core/wizard";
import { Button, Finding, Mark, WAX } from "../ui";
import { decorate, tokenize, type WzdRangeMark } from "./highlight.js";
import { cn } from "../../lib/cn";

const SELECTED_MARK = "selected";
const TEXT_SELECTION_MARK = "text-selection";

function lineOf(source: string, offset: number): number {
  let line = 1;
  for (let i = 0; i < offset && i < source.length; i += 1) if (source[i] === "\n") line += 1;
  return line;
}

export interface SourcePaneProps {
  source: string;
  onChange: (source: string) => void;
  diagnostics: readonly WzdDiagnostic[];
  selectionRange: [number, number] | null;
  revealToken: number;
  onCursor: (offset: number) => void;
  onFormat: () => void;
  formatted: boolean;
}

const GALLEY_BOX =
  "absolute inset-0 m-0 border-0 px-card pt-[10px] pb-snug font-galley text-galley leading-[24px] phone:text-input-phone break-normal whitespace-pre [tab-size:2]";

const KIND_INK: Record<string, string> = {
  text: "text-graphite",
  punct: "text-graphite-soft",
  component: "text-graphite",
  structure: "text-graphite-soft",
  attr: "text-graphite-soft",
  value: "text-process-blue",
  comment: "text-graphite-soft",
  binding: "text-process-blue",
};

const KIND_FONT: Record<string, string> = {
  component: "font-bold",
  comment: "italic",
  binding: "font-bold",
};

const LINT: Record<string, string> = {
  error: "bg-rubylith-wash-soft underline decoration-wavy decoration-rubylith underline-offset-4",
  warning: "underline decoration-wavy decoration-graphite-tint underline-offset-4",
};

export function SourcePane({
  source,
  onChange,
  diagnostics,
  selectionRange,
  revealToken,
  onCursor,
  onFormat,
  formatted,
}: SourcePaneProps) {
  const textRef = useRef<HTMLTextAreaElement>(null);
  const preRef = useRef<HTMLPreElement>(null);
  const [textSelection, setTextSelection] = useState<[number, number] | null>(null);

  const tokens = useMemo(() => tokenize(source), [source]);

  const spans = useMemo(() => {
    const marks: WzdRangeMark[] = diagnostics.map((d) => ({
      start: d.loc.start.offset,
      end: d.loc.end.offset,
      mark: d.severity,
    }));
    if (selectionRange) {
      marks.push({
        start: selectionRange[0],
        end: selectionRange[1],
        mark: SELECTED_MARK,
      });
    }
    if (textSelection) {
      marks.push({ start: textSelection[0], end: textSelection[1], mark: TEXT_SELECTION_MARK });
    }
    return decorate(tokens, marks, source.length);
  }, [tokens, source.length, diagnostics, selectionRange, textSelection]);

  const messageAt = useCallback(
    (start: number, end: number): string | undefined => {
      const hits = diagnostics.filter(
        (d) => d.loc.start.offset < Math.max(end, start + 1) && d.loc.end.offset + 1 > start,
      );
      return hits.length ? hits.map((d) => `${d.code}: ${d.message}`).join("\n") : undefined;
    },
    [diagnostics],
  );

  const reportCursor = useCallback(() => {
    const el = textRef.current;
    if (!el) return;
    onCursor(el.selectionStart);
    const { selectionStart: start, selectionEnd: end } = el;
    setTextSelection((current) =>
      start === end ? null : current?.[0] === start && current[1] === end ? current : [start, end],
    );
  }, [onCursor]);

  const followScroll = useCallback((top: number, left: number) => {
    const layer = preRef.current;
    if (!layer) return;
    layer.scrollTop = top;
    layer.scrollLeft = left;
  }, []);

  useEffect(() => {
    const handler = (): void => {
      if (document.activeElement === textRef.current) reportCursor();
    };
    document.addEventListener("selectionchange", handler);
    return () => document.removeEventListener("selectionchange", handler);
  }, [reportCursor]);

  useEffect(() => {
    const el = textRef.current;
    if (!el || !selectionRange || revealToken === 0) return;
    el.setSelectionRange(selectionRange[0], selectionRange[1]);
    const line = lineOf(source, selectionRange[0]);
    const lineHeight = parseFloat(getComputedStyle(el).lineHeight) || 20;
    const target = (line - 4) * lineHeight;
    if (target < el.scrollTop || target > el.scrollTop + el.clientHeight - lineHeight * 4) {
      el.scrollTop = Math.max(0, target);
      followScroll(el.scrollTop, el.scrollLeft);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revealToken]);

  const galley = useMemo(() => {
    const out: ReactNode[] = [];
    let run: ReactNode[] | null = null;
    let runStart = 0;
    let picked: ReactNode[] | null = null;
    let pickedStart = 0;
    const closePicked = (): void => {
      if (!picked) return;
      (run ?? out).push(
        <span
          key={`sel-${pickedStart}`}
          data-testid="galley-selection-ground"
          className={cn("bg-non-photo-select", !run && "relative -z-1")}
        >
          {picked}
        </span>,
      );
      picked = null;
    };
    const closeRun = (): void => {
      if (!run) return;
      closePicked();
      out.push(
        <span
          key={`wax-${runStart}`}
          data-testid="galley-wax-run"
          className={cn(WAX, "relative -z-2 [box-decoration-break:clone] [-webkit-box-decoration-break:clone]")}
        >
          {run}
        </span>,
      );
      run = null;
    };
    for (const span of spans) {
      const selected = span.marks.includes(SELECTED_MARK);
      const inSelection = span.marks.includes(TEXT_SELECTION_MARK);
      const ink = inSelection ? "text-graphite" : selected ? "text-wax-ink" : KIND_INK[span.kind];
      const lint = span.marks.filter((m) => m !== SELECTED_MARK && m !== TEXT_SELECTION_MARK);
      const token = (
        <span
          key={`${span.start}-${span.end}`}
          className={cn(ink, KIND_FONT[span.kind], ...lint.map((m) => LINT[m]))}
          title={lint.length > 0 ? messageAt(span.start, span.end) : undefined}
        >
          {source.slice(span.start, span.end)}
        </span>
      );
      if (selected && !run) {
        closePicked();
        run = [];
        runStart = span.start;
      } else if (!selected) {
        closeRun();
      }
      if (inSelection) {
        if (!picked) {
          picked = [];
          pickedStart = span.start;
        }
        picked.push(token);
      } else {
        closePicked();
        (run ?? out).push(token);
      }
    }
    closeRun();
    closePicked();
    return out;
  }, [spans, source, messageAt]);

  const errors = diagnostics.filter((d) => d.severity === "error");
  const warnings = diagnostics.filter((d) => d.severity === "warning");

  return (
    <section aria-label="Source" className="flex h-full min-h-0 min-w-0 flex-col bg-paper shadow-waxed">
      <div className="flex h-[44px] shrink-0 items-center gap-snug border-b border-hairline">
        <span className="inline-flex h-full shrink-0 items-center bg-graphite px-card font-galley text-[13px] leading-[16px] font-bold text-board">
          post.wzd
        </span>
        <span className="flex min-w-0 items-center gap-snug overflow-hidden">
          {errors.length > 0 && (
            <Mark tone="rubylith" icon="alert">
              {errors.length} {errors.length === 1 ? "error" : "errors"}
            </Mark>
          )}
          {warnings.length > 0 && (
            <Mark tone="ink">
              {warnings.length} {warnings.length === 1 ? "warning" : "warnings"}
            </Mark>
          )}
          {errors.length === 0 && warnings.length === 0 && (
            <Mark icon="check" className="[&>svg]:text-process-blue">
              Sets clean
            </Mark>
          )}
        </span>
        <span className="flex-1" />
        <Button
          variant="secondary"
          size="sm"
          className="mr-tight disabled:border-solid disabled:border-field-edge disabled:bg-none disabled:text-graphite"
          onClick={onFormat}
          disabled={formatted}
        >
          {formatted ? "Formatted" : "Format"}
        </Button>
      </div>

      <div className="relative min-h-0 flex-1 overflow-hidden">
        <pre
          data-testid="galley-highlight"
          className={cn(GALLEY_BOX, "pointer-events-none z-0 overflow-hidden bg-transparent text-graphite")}
          ref={preRef}
          aria-hidden="true"
        >
          {galley}
          {"\n "}
        </pre>
        <textarea
          ref={textRef}
          className={cn(
            GALLEY_BOX,
            "resize-none overflow-auto bg-transparent text-transparent caret-graphite selection:bg-transparent selection:text-transparent focus-visible:-outline-offset-2",
          )}
          value={source}
          spellCheck={false}
          wrap="off"
          aria-label="Wizard markup"
          onChange={(event) => onChange(event.target.value)}
          onScroll={(event) => followScroll(event.currentTarget.scrollTop, event.currentTarget.scrollLeft)}
          onClick={reportCursor}
          onKeyUp={reportCursor}
          onFocus={reportCursor}
          onBlur={() => setTextSelection(null)}
        />
      </div>

      <span
        className="h-[10px] shrink-0 bg-[repeating-linear-gradient(135deg,var(--color-graphite-tint)_0_1px,transparent_1px_5px)] opacity-60"
        aria-hidden="true"
      />

      <ul className="max-h-[34%] flex-none overflow-auto border-t border-hairline">
        {diagnostics.map((d, i) => (
          <li key={`${d.code}-${d.loc.start.offset}-${i}`}>
            <Button
              variant="ghost"
              size="sm"
              className="h-auto w-full justify-start px-snug py-[2px] text-left font-normal"
              onClick={() => {
                const el = textRef.current;
                if (!el) return;
                el.focus();
                el.setSelectionRange(d.loc.start.offset, d.loc.end.offset);
                reportCursor();
              }}
            >
              <Finding
                where={`${d.code} · line ${d.loc.start.line}, col ${d.loc.start.column}`}
                muted={d.severity !== "error"}
              >
                {d.message}
              </Finding>
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
