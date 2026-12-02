import { useEffect, useMemo, useRef, useState } from "react";
import type { WzdDocument } from "@newspapper/core/wizard";
import type { TNode, Theme } from "@newspapper/core/templates";
import { CropMarks, Icon, Menu, MenuItem, Mark, RegisterTargets } from "../ui";
import { SlideCanvas } from "./preview/SlideCanvas.js";
import type { NodeGestures } from "./preview/TNodeView.js";
import { dropZones } from "./preview/slots.js";
import { collectStyleProblems } from "./preview/resolve.js";
import { sourceOffsetOf } from "./preview/compileTraced.js";
import type { MeasuredZone } from "./dragTypes.js";
import { elementAtPath, slidePaths, type WzdPath } from "./paths.js";
import { cn } from "../../lib/cn";
import { compile, prefersReducedMotion } from "@/lib/motion";

const FACTORS = [1 / 2, 1 / 4, 1 / 8] as const;
const HEAD_GAP = 8;
const DESKTOP_HEAD = 34;

function stampedOffsets(slides: readonly TNode[]): Set<number> {
  const out = new Set<number>();
  const visit = (node: TNode): void => {
    const at = sourceOffsetOf(node);
    if (at !== null) out.add(at);
    if (node.kind === "box") (node.children ?? []).forEach(visit);
    if (node.kind === "repeat") node.children.forEach(visit);
  };
  slides.forEach(visit);
  return out;
}

export interface PreviewPaneProps {
  doc: WzdDocument | null;
  slides: readonly TNode[];
  theme: Theme | null;
  themeError: string | null;
  stale: boolean;
  selectedPath: WzdPath | null;
  onSelectPath: (path: WzdPath | null) => void;
  gestures: NodeGestures;
  dragType: string | null;
  dragPath?: WzdPath | null;
  activeZoneKey: string | null;
  onZonesMeasured: (slideKey: string, zones: MeasuredZone[]) => void;
  onAddSlide: (index: number) => void;
  onRemoveSlide: (path: WzdPath) => void;
  onNudgeSlide: (path: WzdPath, delta: -1 | 1) => void;
}

const FINDING = "mx-snug mt-tight bg-paper py-[2px] font-chrome text-hint leading-hint font-medium text-grease";

function startsWith(path: WzdPath, prefix: WzdPath): boolean {
  return prefix.length <= path.length && prefix.every((n, i) => path[i] === n);
}

export function PreviewPane(props: PreviewPaneProps) {
  const {
    doc,
    slides,
    theme,
    themeError,
    stale,
    selectedPath,
    onSelectPath,
    gestures,
    dragType,
    dragPath = null,
    activeZoneKey,
    onZonesMeasured,
    onAddSlide,
    onRemoveSlide,
    onNudgeSlide,
  } = props;

  const rowRef = useRef<HTMLDivElement>(null);
  const hasRow = theme !== null;
  const [room, setRoom] = useState({ height: 270 + DESKTOP_HEAD + HEAD_GAP, head: DESKTOP_HEAD });

  useEffect(() => {
    const el = rowRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      const head = el.querySelector<HTMLElement>("[data-slide-head]")?.offsetHeight ?? DESKTOP_HEAD;
      setRoom({ height: entry.contentRect.height, head });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasRow]);

  const paths = useMemo(() => (doc ? slidePaths(doc) : []), [doc]);
  const rendered = useMemo(() => stampedOffsets(slides), [slides]);
  const problems = useMemo(() => (theme ? collectStyleProblems(slides, theme) : []), [slides, theme]);

  const current = selectedPath ? paths.findIndex((p) => startsWith(selectedPath, p)) : -1;

  const selectedOffset = useMemo(() => {
    if (!doc || !selectedPath) return null;
    return elementAtPath(doc, selectedPath)?.loc.start.offset ?? null;
  }, [doc, selectedPath]);

  const slots = useMemo(
    () =>
      paths.map((path) =>
        doc ? dropZones(doc, path, dragType ? { component: dragType, path: dragPath } : null, rendered) : [],
      ),
    [doc, paths, dragType, dragPath, rendered],
  );

  const slideEls = useRef<(HTMLDivElement | null)[]>([]);
  useEffect(() => {
    if (current < 0) return;
    slideEls.current[current]?.scrollIntoView({
      inline: "nearest",
      block: "nearest",
      behavior: prefersReducedMotion() ? "auto" : "smooth",
    });
  }, [current]);

  const fit = room.height - room.head - HEAD_GAP;
  const scale = FACTORS.find((f) => 1080 * f <= fit) ?? FACTORS[FACTORS.length - 1];
  const size = 1080 * scale;

  const marksEls = useRef<(HTMLDivElement | null)[]>([]);
  useEffect(() => {
    marksEls.current.forEach(compile);
  }, [slides]);

  return (
    <section aria-label="Preview" className="flex h-full min-h-0 min-w-0 flex-col bg-board stage-grid shadow-waxed">
      <div className="flex h-[44px] shrink-0 items-center gap-snug border-b border-hairline bg-paper pr-[10px] pl-[14px] phone:h-[48px]">
        <span className="font-chrome text-label leading-label font-semibold text-graphite">Preview</span>
        <span className="font-galley text-label leading-label text-graphite">1 : {Math.round(1 / scale)}</span>
        <span className="font-galley text-label leading-label text-graphite">1080 × 1080</span>
        {stale && <Mark tone="ink">Last good set</Mark>}
        {problems.length > 0 && (
          <Mark tone="rubylith" icon="alert">
            {problems.length} unthemed {problems.length === 1 ? "node" : "nodes"}
          </Mark>
        )}
      </div>

      {themeError && (
        <p className={FINDING} role="alert">
          <Icon name="alert" /> {themeError}
        </p>
      )}

      {problems.length > 0 && (
        <p className={FINDING} role="alert">
          <Icon name="alert" /> The renderer refuses unthemed nodes.
          <span className="mt-[2px] block text-graphite-soft">{problems[0].problems[0]}</span>
        </p>
      )}

      {!theme && (
        <p className="p-card font-chrome text-hint leading-hint font-medium text-graphite-soft">Loading theme…</p>
      )}

      {theme && (
        <div className="relative flex min-h-0 flex-1 flex-col phone:min-h-[330px]">
          <RegisterTargets />
          <div
            ref={rowRef}
            className="flex min-h-0 flex-1 snap-x snap-proximity items-start gap-snug overflow-x-auto overflow-y-hidden px-[36px] py-[8px] phone:px-snug phone:py-[4px]"
          >
            {slides.map((slide, i) => {
              const path = paths[i];
              const isCurrent = i === current;
              return (
                <div
                  key={path ? path.join(".") : `slide-${i}`}
                  ref={(el) => {
                    slideEls.current[i] = el;
                  }}
                  className="flex shrink-0 snap-start scroll-mx-[36px] flex-col gap-tight"
                  style={{ width: size }}
                >
                  <div data-slide-head className="flex h-[34px] items-center justify-between phone:h-(--target)">
                    <button
                      type="button"
                      aria-label={`Slide ${i + 1} of ${slides.length}`}
                      aria-current={isCurrent ? "true" : undefined}
                      className={cn(
                        "h-[26px] cursor-pointer border-0 px-[8px] font-galley text-label leading-label tabular-nums phone:h-(--target)",
                        isCurrent ? "bg-graphite font-bold text-board" : "bg-transparent text-graphite",
                      )}
                      onClick={() => path && onSelectPath(path)}
                    >
                      {i + 1}/{slides.length}
                    </button>
                    <Menu
                      trigger={
                        <button
                          type="button"
                          aria-label={`Slide ${i + 1} actions`}
                          className="grid size-[34px] cursor-pointer place-items-center border-0 bg-transparent p-0 text-graphite active:bg-paper data-popup-open:bg-paper phone:size-(--target) phone:size-(--target)"
                        >
                          <Icon name="more" />
                        </button>
                      }
                    >
                      <MenuItem disabled={i === 0} onClick={() => path && onNudgeSlide(path, -1)}>
                        Move left
                      </MenuItem>
                      <MenuItem disabled={i === slides.length - 1} onClick={() => path && onNudgeSlide(path, 1)}>
                        Move right
                      </MenuItem>
                      <MenuItem onClick={() => onAddSlide(i + 1)}>Add slide after</MenuItem>
                      <MenuItem onClick={() => path && onRemoveSlide(path)}>Delete slide</MenuItem>
                    </Menu>
                  </div>
                  <div
                    className={cn("relative shrink-0", isCurrent && "outline-2 outline-offset-[4px] outline-graphite")}
                    style={{ width: size, height: size }}
                  >
                    <div
                      className="pointer-events-none absolute inset-0"
                      ref={(el) => {
                        marksEls.current[i] = el;
                      }}
                    >
                      <CropMarks />
                    </div>
                    <SlideCanvas
                      slideKey={path ? path.join(".") : `slide-${i}`}
                      slide={slide}
                      theme={theme}
                      scale={scale}
                      selectedOffset={isCurrent ? selectedOffset : null}
                      gestures={gestures}
                      dragActive={dragType !== null}
                      activeZoneKey={activeZoneKey}
                      slots={slots[i] ?? []}
                      onZonesMeasured={onZonesMeasured}
                    />
                  </div>
                </div>
              );
            })}
            <button
              type="button"
              aria-label="Add slide"
              className="mt-[42px] flex shrink-0 cursor-pointer snap-start flex-col items-center justify-center gap-tight border-2 [border-style:dashed] border-graphite-tint bg-transparent p-0 font-chrome text-body leading-body font-semibold text-graphite active:bg-paper phone:mt-[56px]"
              style={{ width: size, height: size }}
              onClick={() => onAddSlide(paths.length)}
            >
              <Icon name="plus" size={24} />
              Add slide
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
