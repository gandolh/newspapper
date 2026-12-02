import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { format, isFormatted, lintSource, parse, WZD_RENDERABLE_NAMES } from "@newspapper/core/wizard";
import type { Theme } from "@newspapper/core/templates";
import { Button, DocBar, EditableTitle, Mark, Select, Skeleton, Tabs, ToastProvider, useToast } from "../ui";
import { api, ApiError, sse } from "@/lib/api";
import type { Post, Settings } from "@/lib/types";
import { SourcePane } from "./SourcePane.js";
import { PreviewPane } from "./PreviewPane.js";
import { InspectorPane } from "./InspectorPane.js";
import { PostDetails } from "./PostDetails.js";
import { PalettePane } from "./PalettePane.js";
import { Splitter } from "./Splitter.js";
import { ImagePicker } from "./ImagePicker.js";
import { compileTraced } from "./preview/compileTraced.js";
import { canContain, type SlotDescriptor } from "./preview/slots.js";
import { zoneAt, type DragPayload, type MeasuredZone } from "./dragTypes.js";
import {
  applyDrop,
  duplicateNode,
  insertComponent,
  nudgeNode,
  removeNode,
  setHeadField,
  setProp,
  setTextContent,
} from "./edits.js";
import { bodyPath, elementAtPath, elementPathAtOffset, samePath, slidePaths, type WzdPath } from "./paths.js";
import { starterDocument } from "./starter.js";
import { withBase } from "@/lib/base";
import { createSaveQueue, type SaveQueue } from "./saveQueue";
import { ErrorBoundary } from "../ErrorBoundary";

export function previewCompileOptions(): { uploadBaseUrl: string } {
  return { uploadBaseUrl: withBase("/uploads") };
}

const PREVIEW_DEBOUNCE_MS = 200;
const AUTOSAVE_DEBOUNCE_MS = 900;
const PHONE_PX = 860;

const PALETTE_NAMES = WZD_RENDERABLE_NAMES.filter((name) => name !== "Slide");

export interface EditorIslandProps {
  postId?: number | null;
  initialMarkup?: string;
  initialTheme?: string;
}

interface ThemeRecord {
  name: string;
  tokens: Theme | null;
}

type SaveState = "clean" | "dirty" | "saving" | "saved" | "error";

type Pane = "source" | "preview" | "inspector";

const PANE_TABS: readonly { value: Pane; label: string }[] = [
  { value: "source", label: "Source" },
  { value: "preview", label: "Preview" },
  { value: "inspector", label: "Inspector" },
];

interface InsertionPoint {
  parentPath: WzdPath;
  index: number;
}

function postIdFromUrl(): number | null {
  if (typeof window === "undefined") return null;
  const raw = new URLSearchParams(window.location.search).get("post");
  const id = raw === null ? Number.NaN : Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function Editor({ postId: propPostId, initialMarkup, initialTheme }: EditorIslandProps) {
  const { addToast } = useToast();

  const [source, setSource] = useState(() => initialMarkup ?? starterDocument());
  const [previewSource, setPreviewSource] = useState(source);
  const [selectedPath, setSelectedPath] = useState<WzdPath | null>(null);
  const [revealToken, setRevealToken] = useState(0);

  const [postId, setPostId] = useState<number | null>(propPostId ?? null);
  const [loading, setLoading] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>("clean");

  const [themes, setThemes] = useState<ThemeRecord[]>([]);
  const [themeName, setThemeName] = useState(initialTheme ?? "");

  const [drag, setDrag] = useState<DragPayload | null>(null);
  const [activeZoneKey, setActiveZoneKey] = useState<string | null>(null);

  const [pickerOpen, setPickerOpen] = useState(false);
  const pendingImage = useRef<{ path: WzdPath } | { insert: InsertionPoint } | { drop: SlotDescriptor } | null>(null);

  const [leftWidth, setLeftWidth] = useState<number | null>(null);
  const [rightWidth, setRightWidth] = useState<number | null>(null);
  const [phone, setPhone] = useState(false);
  const [pane, setPane] = useState<Pane>("preview");
  const [rendering, setRendering] = useState(false);

  const zonesRef = useRef(new Map<string, MeasuredZone[]>());
  const activeZone = useRef<MeasuredZone | null>(null);
  const ghostRef = useRef<HTMLDivElement>(null);
  const sourceRef = useRef(source);
  const dragRef = useRef<DragPayload | null>(null);

  useEffect(() => {
    sourceRef.current = source;
  }, [source]);

  useEffect(() => {
    dragRef.current = drag;
  }, [drag]);

  const parsed = useMemo(() => parse(source), [source]);
  const doc = parsed.doc;
  const broken = parsed.errors.length > 0;
  const diagnostics = useMemo(() => lintSource(source), [source]);
  const formatted = useMemo(() => isFormatted(source), [source]);

  const previewDoc = useMemo(() => parse(previewSource).doc, [previewSource]);
  const theme = useMemo(() => themes.find((t) => t.name === themeName)?.tokens ?? null, [themes, themeName]);
  const compiled = useMemo(
    () => (theme ? compileTraced(previewDoc, theme, previewCompileOptions()) : null),
    [previewDoc, theme],
  );

  const selectionRange = useMemo<[number, number] | null>(() => {
    const el = selectedPath ? elementAtPath(doc, selectedPath) : null;
    return el ? [el.loc.start.offset, el.loc.end.offset] : null;
  }, [doc, selectedPath]);

  useEffect(() => {
    if (broken) return;
    const timer = setTimeout(() => setPreviewSource(source), PREVIEW_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [source, broken]);

  const write = useCallback((next: string, nextSelection?: WzdPath | null) => {
    if (next !== sourceRef.current) {
      sourceRef.current = next;
      setSource(next);
      setDirty(true);
      setSaveState("dirty");
    }
    if (nextSelection !== undefined) {
      setSelectedPath(nextSelection);
      setRevealToken((token) => token + 1);
    }
  }, []);

  const onSourceChange = useCallback((next: string) => {
    sourceRef.current = next;
    setSource(next);
    setDirty(true);
    setSaveState("dirty");
  }, []);

  const onCursor = useCallback(
    (offset: number) => {
      const path = elementPathAtOffset(doc, offset);
      setSelectedPath((current) => (samePath(current, path) ? current : path));
    },
    [doc],
  );

  const selectFromView = useCallback((path: WzdPath | null) => {
    setSelectedPath(path);
    setRevealToken((token) => token + 1);
  }, []);

  const targetFor = useCallback(
    (component: string): InsertionPoint | null => {
      const selected = selectedPath ? elementAtPath(doc, selectedPath) : null;
      if (selected && selectedPath && canContain(selected.type, component)) {
        return { parentPath: selectedPath, index: selected.children.length };
      }
      if (selectedPath && selectedPath.length > 1) {
        const parentAt = selectedPath.slice(0, -1);
        const parent = elementAtPath(doc, parentAt);
        if (parent && canContain(parent.type, component)) {
          return {
            parentPath: parentAt,
            index: selectedPath[selectedPath.length - 1] + 1,
          };
        }
      }
      const slides = slidePaths(doc);
      for (let i = slides.length - 1; i >= 0; i -= 1) {
        const slide = elementAtPath(doc, slides[i]);
        if (slide && canContain(slide.type, component)) {
          return { parentPath: slides[i], index: slide.children.length };
        }
      }
      return null;
    },
    [doc, selectedPath],
  );

  const insertAt = useCallback(
    (at: InsertionPoint, component: string) => {
      if (component === "Image") {
        pendingImage.current = { insert: at };
        setPickerOpen(true);
        return;
      }
      write(insertComponent(sourceRef.current, at.parentPath, at.index, component), [...at.parentPath, at.index]);
    },
    [write],
  );

  const paletteInsert = useCallback(
    (component: string) => {
      const target = targetFor(component);
      if (target) insertAt(target, component);
    },
    [targetFor, insertAt],
  );

  const unavailable = useMemo(() => {
    const out = new Set<string>();
    if (broken) return out;
    for (const name of PALETTE_NAMES) if (!targetFor(name)) out.add(name);
    return out;
  }, [targetFor, broken]);

  const onZonesMeasured = useCallback((slideKey: string, zones: MeasuredZone[]) => {
    if (zones.length) zonesRef.current.set(slideKey, zones);
    else zonesRef.current.delete(slideKey);
  }, []);

  const onDragMove = useCallback((x: number, y: number) => {
    if (ghostRef.current) {
      ghostRef.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      ghostRef.current.style.visibility = "visible";
    }
    const all: MeasuredZone[] = [];
    for (const zones of zonesRef.current.values()) all.push(...zones);
    const hit = zoneAt(all, x, y);
    activeZone.current = hit;
    setActiveZoneKey(hit?.key ?? null);
  }, []);

  const endDrag = useCallback(() => {
    const zone = activeZone.current;
    const payload = dragRef.current;
    activeZone.current = null;
    if (ghostRef.current) ghostRef.current.style.visibility = "hidden";
    setActiveZoneKey(null);
    setDrag(null);
    if (!zone || !payload) return;
    if (payload.kind === "new" && payload.component === "Image") {
      pendingImage.current = { drop: zone.slot };
      setPickerOpen(true);
      return;
    }
    const dropped = applyDrop(sourceRef.current, zone.slot, payload);
    write(dropped.source, dropped.select);
  }, [write]);

  const gestures = useMemo(
    () => ({
      onSelect: (offset: number) => selectFromView(elementPathAtOffset(previewDoc, offset)),
      onDragStart: (offset: number) => {
        const path = elementPathAtOffset(previewDoc, offset);
        const el = path ? elementAtPath(previewDoc, path) : null;
        if (path && el) setDrag({ kind: "move", path, component: el.type });
      },
      onDragMove,
      onDragEnd: endDrag,
    }),
    [previewDoc, onDragMove, endDrag, selectFromView],
  );

  const addSlide = useCallback(
    (index: number) => {
      const at = bodyPath(doc);
      if (!at) return;
      const body = elementAtPath(doc, at);
      const slides = slidePaths(doc);
      const childIndex =
        index >= slides.length ? (body?.children.length ?? 0) : slides[index][slides[index].length - 1];
      write(insertComponent(sourceRef.current, at, childIndex, "Slide"), [...at, childIndex]);
    },
    [doc, write],
  );

  const nudge = useCallback(
    (path: WzdPath, delta: -1 | 1) => {
      const index = path[path.length - 1];
      write(nudgeNode(sourceRef.current, path, delta), [...path.slice(0, -1), Math.max(0, index + delta)]);
    },
    [write],
  );

  useEffect(() => {
    void (async () => {
      try {
        const list = await api<ThemeRecord[]>("/api/themes");
        setThemes(list);
        setThemeName((current) => {
          if (current && list.some((t) => t.name === current && t.tokens)) return current;
          return list.find((t) => t.tokens)?.name ?? current;
        });
      } catch {
        addToast("Could not load the themes.", "error");
      }
    })();
  }, [addToast]);

  useEffect(() => {
    if (initialTheme) return;
    void (async () => {
      try {
        const settings = await api<Settings>("/api/settings");
        setThemeName((current) => current || settings.defaultTheme);
      } catch {
        // The theme list already provides a usable fallback.
      }
    })();
  }, [initialTheme]);

  const themeRef = useRef(themeName);
  const addToastRef = useRef(addToast);
  useEffect(() => {
    themeRef.current = themeName;
    addToastRef.current = addToast;
  }, [themeName, addToast]);
  const saveQueue = useRef<SaveQueue | null>(null);
  useEffect(() => {
    saveQueue.current = createSaveQueue({
      read: () => ({ markup: sourceRef.current, theme: themeRef.current }),
      create: (body) => api<Post>("/api/posts", { method: "POST", json: body }),
      update: (id, body) => api<Post>(`/api/posts/${id}`, { method: "PUT", json: body }),
      onStart: () => setSaveState("saving"),
      onSaved: (body, id, created) => {
        if (created) {
          setPostId(id);
          const url = new URL(window.location.href);
          url.searchParams.set("post", String(id));
          window.history.replaceState({}, "", url);
        }
        const current = body.markup === sourceRef.current && body.theme === themeRef.current;
        if (current) setDirty(false);
        setSaveState(current ? "saved" : "dirty");
      },
      onError: (err) => {
        setSaveState("error");
        addToastRef.current(err instanceof ApiError ? err.message : "Could not save this post.", "error");
      },
    });
  }, []);
  const save = useCallback(() => saveQueue.current?.save() ?? Promise.resolve(), []);

  useEffect(() => {
    if (initialMarkup !== undefined) return;
    const id = propPostId ?? postIdFromUrl();
    if (!id) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    void (async () => {
      try {
        const post = await api<Post>(`/api/posts/${id}`);
        sourceRef.current = post.markup;
        setSource(post.markup);
        setPreviewSource(post.markup);
        setPostId(post.id);
        saveQueue.current?.setId(post.id);
        if (post.theme) setThemeName(post.theme);
        setDirty(false);
        setSaveState("clean");
      } catch (err) {
        const message =
          err instanceof ApiError && err.status === 404
            ? "That post no longer exists."
            : err instanceof ApiError
              ? err.message
              : "Could not open that post.";
        addToastRef.current(message, "error");
      } finally {
        setLoading(false);
      }
    })();
  }, [propPostId, initialMarkup]);

  useEffect(() => {
    if (!dirty || loading) return;
    const timer = setTimeout(() => void save(), AUTOSAVE_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [dirty, loading, source, themeName, save]);

  const render = useCallback(async () => {
    if (!postId) return;
    setRendering(true);
    try {
      await sse(`/api/posts/${postId}/render`, {}, { onEvent: () => undefined });
      addToast("Rendered. The JPEGs are in the output folder.", "success");
    } catch (err) {
      addToast(err instanceof ApiError ? err.message : "Render failed.", "error");
    } finally {
      setRendering(false);
    }
  }, [postId, addToast]);

  useEffect(() => {
    const update = (): void => setPhone(window.innerWidth < PHONE_PX);
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  const errorCount = diagnostics.filter((d) => d.severity === "error").length;

  const sourcePane = (
    <SourcePane
      source={source}
      onChange={onSourceChange}
      diagnostics={diagnostics}
      selectionRange={selectionRange}
      revealToken={revealToken}
      onCursor={onCursor}
      onFormat={() => write(format(source))}
      formatted={formatted}
    />
  );

  const previewPane = (
    <PreviewPane
      doc={previewDoc}
      slides={compiled?.slides ?? []}
      theme={theme}
      themeError={compiled?.themeError ?? null}
      stale={broken}
      selectedPath={selectedPath}
      onSelectPath={selectFromView}
      gestures={gestures}
      dragType={drag?.component ?? null}
      dragPath={drag?.kind === "move" ? drag.path : null}
      activeZoneKey={activeZoneKey}
      onZonesMeasured={onZonesMeasured}
      onAddSlide={addSlide}
      onRemoveSlide={(path) => write(removeNode(sourceRef.current, path), null)}
      onNudgeSlide={nudge}
    />
  );

  const sidePane = (
    <div className="flex flex-col gap-card [perspective:900px] max-[1099px]:flex-row max-[1099px]:flex-wrap max-[1099px]:items-start max-[1099px]:*:flex-[1_1_300px] phone:flex-col phone:*:flex-none">
      <PalettePane
        onDragStart={(component) => setDrag({ kind: "new", component })}
        onDragMove={onDragMove}
        onDragEnd={endDrag}
        onInsert={paletteInsert}
        unavailable={unavailable}
        dragging={drag?.kind === "new" ? drag.component : null}
        disabled={broken}
      />
      <InspectorPane
        doc={doc}
        selectedPath={selectedPath}
        onSelectPath={selectFromView}
        onSetProp={(path, name, value) => write(setProp(sourceRef.current, path, name, value))}
        onSetText={(path, value) => write(setTextContent(sourceRef.current, path, value))}
        onRemove={(path) => write(removeNode(sourceRef.current, path), null)}
        onDuplicate={(path) => write(duplicateNode(sourceRef.current, path))}
        onNudge={nudge}
        onPickImage={(path) => {
          pendingImage.current = { path };
          setPickerOpen(true);
        }}
        disabled={broken}
      />
    </div>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <DocBar>
        <EditableTitle
          className="flex-[1_1_380px] phone:flex-none"
          label="Post title"
          value={doc.head["title"] ?? ""}
          fallback="Untitled post"
          disabled={broken}
          onCommit={(next) => write(setHeadField(sourceRef.current, "title", next))}
        />
        <div className="flex flex-wrap items-end gap-card phone:items-center phone:gap-tight">
          <div className="flex h-[38px] items-center gap-[14px] self-end font-chrome text-body leading-body font-semibold text-graphite-soft phone:h-(--target) phone:gap-snug phone:self-auto">
            <Mark
              tone={errorCount ? "rubylith" : "ink"}
              icon={errorCount ? "alert" : "check"}
              className="text-graphite-soft [&>svg]:text-process-blue"
            >
              {errorCount ? `${errorCount} ${errorCount === 1 ? "error" : "errors"}` : "Compiles"}
            </Mark>
            <Mark tone={saveState === "error" ? "rubylith" : "dim"} icon={saveState === "error" ? "alert" : "disk"}>
              {saveState === "saving"
                ? "Saving…"
                : saveState === "dirty"
                  ? "Unsaved"
                  : saveState === "error"
                    ? "Save failed"
                    : postId
                      ? "Saved"
                      : "New post"}
            </Mark>
          </div>
          <PostDetails
            head={doc.head}
            disabled={broken}
            className="phone:hidden"
            onSetHead={(field, value) => write(setHeadField(sourceRef.current, field, value))}
          />
          <Select
            label="Slide theme"
            labelClassName="phone:sr-only"
            options={themes.filter((t) => t.tokens).map((t) => ({ value: t.name, label: t.name }))}
            value={themeName}
            placeholder="Theme"
            onValueChange={(value) => {
              setThemeName(value);
              setDirty(true);
              setSaveState("dirty");
            }}
            className="min-w-[190px]"
            wrapperClassName="phone:min-w-0 phone:flex-[1_1_150px]"
          />
        </div>
        <div className="flex items-center gap-[10px] self-end phone:self-stretch phone:*:flex-1">
          <PostDetails
            head={doc.head}
            disabled={broken}
            className="hidden phone:inline-flex"
            onSetHead={(field, value) => write(setHeadField(sourceRef.current, field, value))}
          />
          <Button
            variant="secondary"
            className="disabled:border-solid disabled:border-field-edge disabled:bg-none disabled:text-graphite-soft"
            onClick={() => void save()}
            disabled={!dirty || saveState === "saving"}
          >
            Save
          </Button>
          <Button loading={rendering} disabled={!postId || errorCount > 0 || dirty} onClick={() => void render()}>
            Render
          </Button>
        </div>
      </DocBar>

      {loading && (
        <div className="p-card">
          <Skeleton height={320} />
        </div>
      )}

      {!loading && phone && (
        <Tabs
          label="Editor pane"
          tabs={PANE_TABS}
          value={pane}
          onValueChange={setPane}
          className="flex min-h-0 flex-1 flex-col"
          listClassName="flex gap-[6px] px-card py-tight"
          panelClassName="min-h-0 flex-1 px-card pb-card"
        >
          {(name) => {
            if (name === "source")
              return <div className="h-[calc(100dvh-var(--bottom-bar-h)-220px)] min-h-[320px]">{sourcePane}</div>;
            if (name === "preview")
              return <div className="h-[calc(100dvh-var(--bottom-bar-h)-220px)] min-h-[320px]">{previewPane}</div>;
            return sidePane;
          }}
        </Tabs>
      )}

      {!loading && !phone && (
        <div
          className="relative grid min-h-0 flex-1 grid-cols-[var(--left,400px)_minmax(0,1fr)_var(--right,300px)] grid-rows-[minmax(0,1fr)] items-stretch gap-column px-gutter py-card max-[1099px]:grid-cols-[var(--left,380px)_minmax(0,1fr)] max-[1099px]:grid-rows-none max-[1099px]:pb-[40px] min-[1400px]:grid-cols-[var(--left,560px)_minmax(0,1fr)_var(--right,300px)]"
          style={
            {
              ...(leftWidth !== null && { "--left": `${leftWidth}px` }),
              ...(rightWidth !== null && { "--right": `${rightWidth}px` }),
            } as CSSProperties
          }
        >
          <div className="min-h-0 min-w-0 max-[1099px]:h-[640px]">{sourcePane}</div>
          <div className="min-h-0 min-w-0 max-[1099px]:h-[640px]">{previewPane}</div>
          <aside
            aria-label="Palette and inspector"
            className="-mr-tight min-h-0 [scrollbar-width:thin] overflow-x-hidden overflow-y-auto [mask-image:linear-gradient(to_bottom,var(--color-graphite)_calc(100%-16px),transparent)] pr-tight pb-card max-[1099px]:col-span-full max-[1099px]:mr-0 max-[1099px]:overflow-visible max-[1099px]:[mask-image:none] max-[1099px]:pr-0 max-[1099px]:pb-0"
          >
            {sidePane}
          </aside>
          <Splitter
            width={leftWidth ?? (window.innerWidth >= 1400 ? 560 : 400)}
            min={240}
            max={800}
            label="Resize the source pane"
            onResize={setLeftWidth}
            className="left-[calc(var(--spacing-gutter)+var(--left,400px))] min-[1400px]:left-[calc(var(--spacing-gutter)+var(--left,560px))]"
          />
          <Splitter
            width={rightWidth ?? 300}
            min={260}
            max={620}
            direction={-1}
            label="Resize the inspector pane"
            onResize={setRightWidth}
            className="right-[calc(var(--spacing-gutter)+var(--right,300px)+var(--spacing-column))]"
          />
        </div>
      )}

      <div
        ref={ghostRef}
        className="pointer-events-none invisible fixed top-0 left-0 z-ghost mt-half ml-half [transform:translate3d(-1000px,-1000px,0)] bg-paper px-snug py-[4px] font-chrome text-hint leading-hint font-bold text-graphite shadow-waxed"
        aria-hidden="true"
      >
        {drag?.component ?? ""}
      </div>

      <ImagePicker
        open={pickerOpen}
        onClose={() => {
          setPickerOpen(false);
          pendingImage.current = null;
        }}
        onChoose={(ref) => {
          const pending = pendingImage.current;
          pendingImage.current = null;
          if (!pending) return;
          if ("path" in pending) {
            write(setProp(sourceRef.current, pending.path, "src", ref));
            return;
          }
          if ("drop" in pending) {
            const dropped = applyDrop(
              sourceRef.current,
              pending.drop,
              { kind: "new", component: "Image" },
              { src: ref },
            );
            write(dropped.source, dropped.select);
            return;
          }
          const { parentPath, index } = pending.insert;
          write(
            insertComponent(sourceRef.current, parentPath, index, "Image", {
              src: ref,
            }),
            [...parentPath, index],
          );
        }}
      />
    </div>
  );
}

export function EditorIsland(props: EditorIslandProps) {
  return (
    <ToastProvider>
      <ErrorBoundary>
        <Editor {...props} />
      </ErrorBoundary>
    </ToastProvider>
  );
}
