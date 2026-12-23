import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { parse } from "@newspapper/core/wizard";
import type { Theme } from "@newspapper/core/templates";
import { Button, CropMarks, FullScreenDialog, Icon, Mark } from "../ui";
import { compileTraced } from "../editor/preview/compileTraced.js";
import { SLIDE_SIZE, SlideCanvas, type SlideNodes } from "../editor/preview/SlideCanvas.js";
import type { NodeGestures } from "../editor/preview/TNodeView.js";
import { duplicateNode, insertComponent } from "../editor/edits.js";
import {
  elementAtPath,
  elementPathAtOffset,
  isAncestorPath,
  samePath,
  slidePaths,
  type WzdPath,
} from "../editor/paths.js";
import { BlockToolbar } from "./BlockToolbar.js";
import { applyDrop } from "./drop.js";
import { zoneAt, type DragPayload, type DragSession, type MeasuredZone } from "./dragTypes.js";
import { DropMark } from "./DropMark.js";
import { FieldMark } from "./FieldMark.js";
import { FIELD_LABELS, typing, useTextEdit } from "./useTextEdit.js";
import { insertionPoint, PALETTE_NAMES } from "./insertion.js";
import { measureZones, stampedOffsets } from "./measure.js";
import { PalettePane } from "./PalettePane.js";
import { dropZones, type SlotDescriptor } from "./slots.js";

const SMALLEST_SCALE = 1 / 4;
const SCALES = [1 / 2, SMALLEST_SCALE] as const;

export interface LayoutEditorProps {
  open: boolean;
  source: string;
  slideIndex: number;
  selection: WzdPath | null;
  theme: Theme | null;
  uploadBaseUrl: string;
  onChange: (source: string, selection: WzdPath | null) => void;
  onRemove: (path: WzdPath) => void;
  onSlideChange: (index: number) => void;
  requestImage: () => Promise<string | null>;
  onClose: () => void;
  editOnOpen?: boolean;
}

export function LayoutEditor({
  open,
  source,
  slideIndex,
  selection,
  theme,
  uploadBaseUrl,
  onChange,
  onRemove,
  onSlideChange,
  requestImage,
  onClose,
  editOnOpen = false,
}: LayoutEditorProps) {
  const [scale, setScale] = useState<number>(SMALLEST_SCALE);
  const [stage, setStage] = useState<HTMLElement | null>(null);
  const [drag, setDrag] = useState<DragPayload | null>(null);
  const [active, setActive] = useState<MeasuredZone | null>(null);
  const [imagePending, setImagePending] = useState(false);

  const nodesRef = useRef<SlideNodes>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const ghostRef = useRef<HTMLDivElement>(null);
  const sourceRef = useRef(source);
  const session = useRef<DragSession | null>(null);

  useEffect(() => {
    sourceRef.current = source;
  }, [source]);

  const parsed = useMemo(() => parse(source), [source]);
  const doc = parsed.doc;
  const broken = parsed.errors.length > 0;
  const paths = useMemo(() => slidePaths(doc), [doc]);
  const count = paths.length;
  const index = Math.min(Math.max(slideIndex, 0), Math.max(count - 1, 0));
  const slidePath = paths[index] ?? null;

  const compiled = useMemo(
    () => (theme && !broken ? compileTraced(doc, theme, { uploadBaseUrl }) : null),
    [doc, theme, broken, uploadBaseUrl],
  );
  const slide = compiled?.slides[index] ?? null;
  const rendered = useMemo(() => stampedOffsets(slide), [slide]);

  const shown =
    selection && slidePath && (samePath(selection, slidePath) || isAncestorPath(slidePath, selection))
      ? selection
      : null;
  const block = shown && slidePath && shown.length > slidePath.length ? shown : null;
  const selectedOffset = shown ? (elementAtPath(doc, shown)?.loc.start.offset ?? null) : null;

  useEffect(() => {
    if (!stage) return;
    const observer = new ResizeObserver(([entry]) => {
      if (!entry) return;
      const room = Math.min(entry.contentRect.width, entry.contentRect.height);
      setScale(SCALES.find((f) => SLIDE_SIZE * f <= room) ?? SMALLEST_SCALE);
    });
    observer.observe(stage);
    return () => observer.disconnect();
  }, [stage]);

  const hitAt = useCallback((x: number, y: number) => {
    const current = session.current;
    if (!current) return;
    current.x = x;
    current.y = y;
    current.hit = zoneAt(current.zones, x, y);
    setActive(current.hit);
  }, []);

  const remeasure = useCallback(() => {
    const current = session.current;
    if (!current) return;
    current.zones = current.measure();
    hitAt(current.x, current.y);
  }, [hitAt]);

  useEffect(() => () => document.removeEventListener("scroll", remeasure, true), [remeasure]);

  const beginDrag = useCallback(
    (payload: DragPayload) => {
      if (!slidePath) return;
      const subject = { component: payload.component, path: payload.kind === "move" ? payload.path : null };
      const zones = dropZones(doc, slidePath, subject, rendered);
      const measure = (): MeasuredZone[] =>
        nodesRef.current && frameRef.current ? measureZones(zones, nodesRef.current, frameRef.current) : [];
      session.current = { payload, zones: measure(), hit: null, x: -1, y: -1, measure };
      document.addEventListener("scroll", remeasure, true);
      setDrag(payload);
    },
    [doc, slidePath, rendered, remeasure],
  );

  const moveDrag = useCallback(
    (x: number, y: number) => {
      if (ghostRef.current) {
        ghostRef.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
        ghostRef.current.style.visibility = "visible";
      }
      hitAt(x, y);
    },
    [hitAt],
  );

  const stopDrag = useCallback((): DragSession | null => {
    document.removeEventListener("scroll", remeasure, true);
    const ended = session.current;
    session.current = null;
    if (ghostRef.current) ghostRef.current.style.visibility = "hidden";
    setActive(null);
    setDrag(null);
    return ended;
  }, [remeasure]);

  const askImage = useCallback(
    async (apply: (ref: string) => void) => {
      setImagePending(true);
      try {
        const ref = await requestImage();
        if (ref) apply(ref);
      } finally {
        setImagePending(false);
      }
    },
    [requestImage],
  );

  const drop = useCallback(
    (slot: SlotDescriptor, payload: DragPayload) => {
      if (payload.kind === "new" && payload.component === "Image") {
        void askImage((ref) => {
          const dropped = applyDrop(sourceRef.current, slot, payload, { src: ref });
          onChange(dropped.source, dropped.select);
        });
        return;
      }
      const dropped = applyDrop(sourceRef.current, slot, payload);
      onChange(dropped.source, dropped.select);
    },
    [askImage, onChange],
  );

  const endDrag = useCallback(() => {
    const ended = stopDrag();
    if (ended?.hit) drop(ended.hit.slot, ended.payload);
  }, [stopDrag, drop]);

  const insert = useCallback(
    (component: string) => {
      const at = slidePath ? insertionPoint(doc, slidePath, selection, component) : null;
      if (!at) return;
      const place = (props: Record<string, string> = {}): void =>
        onChange(insertComponent(sourceRef.current, at.parentPath, at.index, component, props), [
          ...at.parentPath,
          at.index,
        ]);
      if (component === "Image") {
        void askImage((ref) => place({ src: ref }));
        return;
      }
      place();
    },
    [doc, slidePath, selection, onChange, askImage],
  );

  const unavailable = useMemo(() => {
    const out = new Set<string>();
    if (broken) return out;
    for (const name of PALETTE_NAMES) {
      if (!slidePath || !insertionPoint(doc, slidePath, selection, name)) out.add(name);
    }
    return out;
  }, [doc, slidePath, selection, broken]);

  const text = useTextEdit({ doc, broken, open, openEditing: editOnOpen, selection, stage, sourceRef, onChange });
  const { editing, beginEdit, cancelEdit } = text;

  const gestures = useMemo<NodeGestures>(
    () => ({
      onSelect: (offset) => onChange(sourceRef.current, elementPathAtOffset(doc, offset)),
      onOpen: (offset) => {
        if (broken) return;
        const path = elementPathAtOffset(doc, offset);
        if (!path) return;
        onChange(sourceRef.current, path);
        beginEdit(path);
      },
      editing: text.gesture,
      drag: broken
        ? undefined
        : {
            onStart: (offset) => {
              const path = elementPathAtOffset(doc, offset);
              const el = path ? elementAtPath(doc, path) : null;
              if (path && el) beginDrag({ kind: "move", path, component: el.type });
            },
            onMove: moveDrag,
            onEnd: endDrag,
          },
    }),
    [doc, broken, onChange, beginDrag, moveDrag, endDrag, beginEdit, text.gesture],
  );

  const removeBlock = useCallback(() => {
    if (!block) return;
    onRemove(block);
    stage?.focus();
  }, [block, onRemove, stage]);

  const duplicateBlock = useCallback(() => {
    if (block) onChange(duplicateNode(sourceRef.current, block), block);
  }, [block, onChange]);

  const goTo = (next: number): void => {
    const path = paths[next];
    if (!path) return;
    cancelEdit();
    onSlideChange(next);
    onChange(sourceRef.current, path);
  };

  const close = (): void => {
    if (imagePending) return;
    stopDrag();
    cancelEdit();
    onClose();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.key !== "Delete" && event.key !== "Backspace") return;
    if (!block || typing(event.target)) return;
    event.preventDefault();
    removeBlock();
  };

  const size = SLIDE_SIZE * scale;

  return (
    <FullScreenDialog
      open={open}
      onClose={close}
      onKeyDown={onKeyDown}
      title={
        count ? (
          <>
            <span aria-hidden="true">
              {index + 1}/{count}
            </span>
            <span className="sr-only">
              Slide {index + 1} of {count}
            </span>
          </>
        ) : (
          "No slides"
        )
      }
      tools={
        <>
          <Button
            variant="secondary"
            size="sm"
            aria-label="Previous slide"
            disabled={index <= 0}
            onClick={() => goTo(index - 1)}
          >
            <Icon name="chevronRight" className="rotate-180" />
          </Button>
          <Button
            variant="secondary"
            size="sm"
            aria-label="Next slide"
            disabled={index >= count - 1}
            onClick={() => goTo(index + 1)}
          >
            <Icon name="chevronRight" />
          </Button>
          {broken && (
            <Mark tone="rubylith" icon="alert">
              The source has errors
            </Mark>
          )}
        </>
      }
    >
      <div className="flex min-h-0 flex-1 phone:flex-col">
        <div className="w-[264px] shrink-0 [scrollbar-width:thin] overflow-y-auto border-r border-hairline p-card phone:order-last phone:w-auto phone:overflow-x-auto phone:overflow-y-hidden phone:border-t phone:border-r-0 phone:p-tight">
          <PalettePane
            onDragStart={(component) => beginDrag({ kind: "new", component })}
            onDragMove={moveDrag}
            onDragEnd={endDrag}
            onInsert={insert}
            unavailable={unavailable}
            dragging={drag?.kind === "new" ? drag.component : null}
            disabled={broken || !slidePath}
          />
        </div>
        <section
          ref={setStage}
          tabIndex={-1}
          data-autofocus
          aria-label="Slide canvas"
          className="relative flex min-h-0 min-w-0 flex-1 overflow-auto bg-board stage-grid p-column outline-none phone:p-snug"
        >
          {!theme && (
            <p className="m-auto font-chrome text-hint leading-hint font-medium text-graphite-soft">Loading theme…</p>
          )}
          {theme && broken && (
            <p className="m-auto font-chrome text-hint leading-hint font-medium text-grease" role="alert">
              Fix the errors in the source, then edit the layout.
            </p>
          )}
          {theme && slide && (
            <div ref={frameRef} className="relative m-auto shrink-0" style={{ width: size, height: size }}>
              <CropMarks />
              <SlideCanvas
                slide={slide}
                theme={theme}
                scale={scale}
                selectedOffset={selectedOffset}
                gestures={gestures}
                nodes={nodesRef}
              />
              <DropMark zone={drag ? active : null} />
              {editing?.field && (
                <FieldMark
                  frame={frameRef}
                  nodes={nodesRef}
                  offset={editing.offset}
                  label={FIELD_LABELS[editing.field] ?? editing.field}
                  layout={[slide, scale]}
                />
              )}
              {block && selectedOffset !== null && !drag && !editing && (
                <BlockToolbar
                  frame={frameRef}
                  nodes={nodesRef}
                  offset={selectedOffset}
                  layout={[slide, scale]}
                  onDuplicate={duplicateBlock}
                  onDelete={removeBlock}
                />
              )}
            </div>
          )}
        </section>
      </div>
      <div
        ref={ghostRef}
        className="pointer-events-none invisible fixed top-0 left-0 z-ghost mt-half ml-half [transform:translate3d(-1000px,-1000px,0)] bg-paper px-snug py-[4px] font-chrome text-hint leading-hint font-bold text-graphite shadow-waxed"
        aria-hidden="true"
      >
        {drag?.component ?? ""}
      </div>
    </FullScreenDialog>
  );
}
