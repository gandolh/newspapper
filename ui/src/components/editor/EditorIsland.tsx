import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { format, isFormatted, getComponentSpec, lintSource, parse } from "@newspapper/core/wizard";
import type { Theme } from "@newspapper/core/templates";
import {
  Button,
  DocBar,
  EditableTitle,
  EmptyState,
  LoadError,
  Mark,
  Select,
  Skeleton,
  Tabs,
  ToastProvider,
  useToast,
} from "../ui";
import { guardLeaving, navigate } from "@/router";
import { api, ApiError, loginUrl, sse } from "@/lib/api";
import type { Post, Settings } from "@/lib/types";
import { ChangedElsewhere } from "./ChangedElsewhere";
import { SourcePane } from "./SourcePane.js";
import { PreviewPane } from "./PreviewPane.js";
import { InspectorPane } from "./InspectorPane.js";
import { PostDetails } from "./PostDetails.js";
import { Splitter } from "./Splitter.js";
import { ImagePicker } from "./ImagePicker.js";
import { compileTraced } from "./preview/compileTraced.js";
import type { NodeGestures } from "./preview/TNodeView.js";
import { LayoutEditor } from "../layout-editor";
import {
  duplicateNode,
  insertComponent,
  nudgeNode,
  removeNode,
  setHeadField,
  setProp,
  setTextContent,
} from "./edits.js";
import {
  bodyPath,
  elementAtPath,
  elementPathAtOffset,
  isAncestorPath,
  samePath,
  slidePaths,
  type WzdPath,
} from "./paths.js";
import { starterDocument } from "./starter.js";
import { withBase } from "@/lib/base";
import { createLeaving, type LeaveQuestion, type Leaving } from "./leaving";
import { LeaveDialog } from "./LeaveDialog";
import { createSaveQueue, type SaveBody, type SaveQueue, type StoredPost } from "./saveQueue";
import { ErrorBoundary } from "../ErrorBoundary";

export function previewCompileOptions(): { uploadBaseUrl: string } {
  return { uploadBaseUrl: withBase("/uploads") };
}

const PREVIEW_DEBOUNCE_MS = 200;
const AUTOSAVE_DEBOUNCE_MS = 900;
const UNDO_MS = 8000;
const PHONE_PX = 860;
const KEEPALIVE_LIMIT_BYTES = 64 * 1024;

export interface EditorIslandProps {
  postId?: number | null;
  initialMarkup?: string;
  initialTheme?: string;
}

interface ThemeRecord {
  name: string;
  tokens: Theme | null;
}

type SaveState = "clean" | "dirty" | "saving" | "saved" | "error" | "signed-out";

type LoadFailure = { gone: true } | { gone: false; reason: string };

type Pane = "source" | "preview" | "inspector";

const PANE_TABS: readonly { value: Pane; label: string }[] = [
  { value: "source", label: "Source" },
  { value: "preview", label: "Preview" },
  { value: "inspector", label: "Inspector" },
];

function postIdFromUrl(): number | null {
  if (typeof window === "undefined") return null;
  const raw = new URLSearchParams(window.location.search).get("post");
  const id = raw === null ? Number.NaN : Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

interface PostRequest extends SaveBody {
  key?: string;
  basedOn: string | null | undefined;
}

function sendPost(path: string, method: "POST" | "PUT", body: PostRequest): Promise<Post> {
  const bytes = new TextEncoder().encode(JSON.stringify(body)).length;
  return api<Post>(path, {
    method,
    json: body,
    skipAuthRedirect: true,
    keepalive: bytes <= KEEPALIVE_LIMIT_BYTES,
  });
}

function finishField(): void {
  const field = document.activeElement;
  if (field instanceof HTMLElement && field.matches("input, textarea, [contenteditable]")) field.blur();
}

function Editor({ postId: propPostId, initialMarkup, initialTheme }: EditorIslandProps) {
  const { addToast, closeToast } = useToast();

  const [source, setSource] = useState(() => initialMarkup ?? starterDocument());
  const [previewSource, setPreviewSource] = useState(source);
  const [selectedPath, setSelectedPath] = useState<WzdPath | null>(null);
  const [revealToken, setRevealToken] = useState(0);

  const [postId, setPostId] = useState<number | null>(null);
  const [openId] = useState(() => (initialMarkup === undefined ? (propPostId ?? postIdFromUrl()) : null));
  const [attempt, setAttempt] = useState(0);
  const [loading, setLoading] = useState(openId !== null);
  const [failure, setFailure] = useState<LoadFailure | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>("clean");
  const [leaveQuestion, setLeaveQuestion] = useState<LeaveQuestion | null>(null);
  const [newer, setNewer] = useState<StoredPost | null>(null);
  const unsaved = useRef(false);

  const [themes, setThemes] = useState<ThemeRecord[]>([]);
  const [themeName, setThemeName] = useState(initialTheme ?? "");

  const [layoutSlide, setLayoutSlide] = useState<number | null>(null);
  const [layoutEditing, setLayoutEditing] = useState(false);

  const [pickerOpen, setPickerOpen] = useState(false);
  const pendingImage = useRef<WzdPath | null>(null);
  const imageRequest = useRef<((ref: string | null) => void) | null>(null);

  const [leftWidth, setLeftWidth] = useState<number | null>(null);
  const [rightWidth, setRightWidth] = useState<number | null>(null);
  const [phone, setPhone] = useState(false);
  const [pane, setPane] = useState<Pane>("preview");
  const [rendering, setRendering] = useState(false);

  const sourceRef = useRef(source);

  useEffect(() => {
    sourceRef.current = source;
  }, [source]);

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

  const saveQueue = useRef<SaveQueue | null>(null);
  const save = useCallback(() => saveQueue.current?.save() ?? Promise.resolve(), []);

  const markUnsaved = useCallback(() => {
    unsaved.current = true;
    setDirty(true);
    setSaveState("dirty");
    if (document.visibilityState === "hidden") void save();
  }, [save]);

  const offerRef = useRef<string | null>(null);
  const newerOfferRef = useRef<string | null>(null);
  const endOffer = useCallback(() => {
    if (offerRef.current !== null) closeToast(offerRef.current);
    offerRef.current = null;
  }, [closeToast]);

  const onSourceChange = useCallback(
    (next: string) => {
      if (next !== sourceRef.current) endOffer();
      sourceRef.current = next;
      setSource(next);
      markUnsaved();
    },
    [markUnsaved, endOffer],
  );

  const write = useCallback(
    (next: string, nextSelection?: WzdPath | null) => {
      if (next !== sourceRef.current) onSourceChange(next);
      if (nextSelection !== undefined) {
        setSelectedPath(nextSelection);
        setRevealToken((token) => token + 1);
      }
    },
    [onSourceChange],
  );

  const remove = useCallback(
    (path: WzdPath) => {
      const before = sourceRef.current;
      const next = removeNode(before, path);
      if (next === before) return;
      const slide = elementAtPath(parse(before).doc, path)?.type === "Slide";
      write(next, null);
      offerRef.current = addToast(slide ? "Slide deleted" : "Block deleted", "info", UNDO_MS, {
        label: "Undo",
        onClick: () => {
          write(before, path);
          const slides = slidePaths(parse(before).doc);
          const index = slides.findIndex((s) => isAncestorPath(s, path));
          setLayoutSlide((open) => (open === null || index < 0 ? open : index));
        },
      });
    },
    [write, addToast],
  );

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

  const openLayout = useCallback(
    (doc: typeof previewDoc, path: WzdPath | null, editText = false) => {
      if (!path) return;
      const index = slidePaths(doc).findIndex((slide) => samePath(slide, path) || isAncestorPath(slide, path));
      if (index < 0) return;
      selectFromView(path);
      setLayoutEditing(editText);
      setLayoutSlide(index);
    },
    [selectFromView],
  );

  const gestures = useMemo<NodeGestures>(
    () => ({
      onSelect: (offset) => selectFromView(elementPathAtOffset(previewDoc, offset)),
      onOpen: (offset) => {
        const path = elementPathAtOffset(previewDoc, offset);
        const type = path && previewDoc ? elementAtPath(previewDoc, path)?.type : undefined;
        openLayout(previewDoc, path, type !== undefined && getComponentSpec(type)?.children === "text");
      },
    }),
    [previewDoc, selectFromView, openLayout],
  );

  const editSlide = useCallback(
    (index: number) => {
      const path = slidePaths(previewDoc)[index];
      if (!path) return;
      const keep = selectedPath && (samePath(selectedPath, path) || isAncestorPath(path, selectedPath));
      openLayout(previewDoc, keep ? selectedPath : path);
    },
    [previewDoc, selectedPath, openLayout],
  );

  const requestImage = useCallback(
    () =>
      new Promise<string | null>((resolve) => {
        imageRequest.current?.(null);
        imageRequest.current = resolve;
        pendingImage.current = null;
        setPickerOpen(true);
      }),
    [],
  );

  const addSlide = useCallback(
    (index: number) => {
      const at = bodyPath(doc);
      if (!at) return;
      const body = elementAtPath(doc, at);
      const childIndex = slidePaths(doc)[index]?.at(-1) ?? body?.children.length ?? 0;
      write(insertComponent(sourceRef.current, at, childIndex, "Slide"), [...at, childIndex]);
    },
    [doc, write],
  );

  const nudge = useCallback(
    (path: WzdPath, delta: -1 | 1) => {
      const index = path.at(-1);
      if (index === undefined) return;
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
  const leavingRef = useRef<Leaving | null>(null);
  const saidRef = useRef<string | null>(null);
  useEffect(() => {
    let open = true;
    const queue = createSaveQueue({
      read: () => ({ markup: sourceRef.current, theme: themeRef.current }),
      create: (body, key) => sendPost("/api/posts", "POST", { ...body, key, basedOn: null }),
      update: (id, body, basedOn) => sendPost(`/api/posts/${id}`, "PUT", { ...body, basedOn }),
      onStart: () => setSaveState("saving"),
      onSaved: (body, id, created) => {
        if (!open) return;
        saidRef.current = null;
        if (created) {
          setPostId(id);
          navigate(`/?post=${id}`, { replace: true });
        }
        const current = body.markup === sourceRef.current && body.theme === themeRef.current;
        if (current) {
          unsaved.current = false;
          setDirty(false);
        }
        setSaveState(current ? "saved" : "dirty");
        leaving.saved();
      },
      onChangedElsewhere: (post) => {
        if (!open) return;
        saidRef.current = null;
        setSaveState("dirty");
        setNewer(post);
        leaving.failed("failed");
      },
      onError: (err) => {
        const signedOut = err instanceof ApiError && err.status === 401;
        leaving.failed(signedOut ? "signed-out" : "failed");
        if (signedOut) {
          setSaveState("signed-out");
          return;
        }
        setSaveState("error");
        const message = err instanceof ApiError ? err.message : "Could not save this post.";
        if (message !== saidRef.current) addToastRef.current(message, "error");
        saidRef.current = message;
      },
    });
    const leaving = createLeaving({
      unsaved: () => unsaved.current,
      save: () => {
        if (queue.asking) leaving.failed("failed");
        else void queue.save();
      },
      ask: setLeaveQuestion,
    });
    saveQueue.current = queue;
    leavingRef.current = leaving;
    const unguard = guardLeaving((go) => {
      finishField();
      leaving.leave(go);
    });
    const onOnline = (): void => queue.retryNow();
    const onVisibility = (): void => {
      if (document.visibilityState === "visible") queue.retryNow();
      else if (unsaved.current) void queue.save();
    };
    const onBeforeUnload = (event: BeforeUnloadEvent): void => {
      if (!unsaved.current) finishField();
      if (unsaved.current && !leaving.givenUp) event.preventDefault();
    };
    window.addEventListener("online", onOnline);
    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      open = false;
      window.removeEventListener("online", onOnline);
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("visibilitychange", onVisibility);
      unguard();
      leaving.stay();
      queue.close();
    };
  }, []);

  const showPost = useCallback((post: StoredPost) => {
    sourceRef.current = post.markup;
    setSource(post.markup);
    setPreviewSource(post.markup);
    setPostId(post.id);
    saveQueue.current?.open(post);
    if (post.theme) setThemeName(post.theme);
    unsaved.current = false;
    setDirty(false);
    setSaveState("clean");
  }, []);

  const loadNewer = (post: StoredPost): void => {
    const mine = { markup: sourceRef.current, theme: themeName };
    endOffer();
    setNewer(null);
    showPost(post);
    setSelectedPath(null);
    if (postId === null) navigate(`/?post=${post.id}`, { replace: true });
    const offer = addToast("The newer text is here", "info", UNDO_MS, {
      label: "Undo",
      onClick: () => {
        saveQueue.current?.askAgain();
        setNewer(post);
        setThemeName(mine.theme);
        onSourceChange(mine.markup);
        endOffer();
      },
    });
    offerRef.current = offer;
    newerOfferRef.current = offer;
  };

  const keepMine = (): void => {
    setNewer(null);
    void saveQueue.current?.keepMine();
  };

  useEffect(() => {
    if (openId === null) return;
    void (async () => {
      try {
        showPost(await api<Post>(`/api/posts/${openId}`));
      } catch (err) {
        setFailure(
          err instanceof ApiError && err.status === 404
            ? { gone: true }
            : { gone: false, reason: err instanceof ApiError ? err.message : "The server did not answer." },
        );
      } finally {
        setLoading(false);
      }
    })();
  }, [openId, attempt, showPost]);

  useEffect(() => {
    if (!dirty || loading) return;
    saveQueue.current?.cancelRetry();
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

  const retryLoad = (): void => {
    setFailure(null);
    setLoading(true);
    setAttempt((count) => count + 1);
  };
  const startNewPost = (): void => {
    setFailure(null);
    navigate("/", { replace: true });
  };

  const ready = !loading && failure === null;
  const errorCount = diagnostics.filter((d) => d.severity === "error").length;
  const saveFailed = newer !== null || saveState === "error" || saveState === "signed-out";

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
      onEditSlide={editSlide}
      onAddSlide={addSlide}
      onRemoveSlide={remove}
      onNudgeSlide={nudge}
    />
  );

  const sidePane = (
    <div className="flex flex-col gap-card [perspective:900px] max-[1099px]:flex-row max-[1099px]:flex-wrap max-[1099px]:items-start max-[1099px]:*:flex-[1_1_300px] phone:flex-col phone:*:flex-none">
      <InspectorPane
        doc={doc}
        selectedPath={selectedPath}
        onSelectPath={selectFromView}
        onSetProp={(path, name, value) => write(setProp(sourceRef.current, path, name, value))}
        onSetText={(path, value) => write(setTextContent(sourceRef.current, path, value))}
        onRemove={remove}
        onDuplicate={(path) => write(duplicateNode(sourceRef.current, path))}
        onNudge={nudge}
        onPickImage={(path) => {
          pendingImage.current = path;
          setPickerOpen(true);
        }}
        disabled={broken}
      />
    </div>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {ready && (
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
              <Mark tone={saveFailed ? "rubylith" : "dim"} icon={saveFailed ? "alert" : "disk"}>
                {newer ? (
                  "Not saved, waiting for you"
                ) : saveState === "signed-out" ? (
                  <>
                    Signed out, not saved
                    <a
                      href={loginUrl()}
                      target="_blank"
                      rel="noreferrer"
                      className="text-graphite underline decoration-1 underline-offset-[3px] hover:text-graphite-deep phone:flex phone:min-h-[44px] phone:items-center"
                    >
                      Sign in
                    </a>
                  </>
                ) : saveState === "saving" ? (
                  "Saving…"
                ) : saveState === "dirty" ? (
                  "Unsaved"
                ) : saveState === "error" ? (
                  "Save failed"
                ) : postId ? (
                  "Saved"
                ) : (
                  "New post"
                )}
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
                if (offerRef.current === newerOfferRef.current) endOffer();
                markUnsaved();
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
              disabled={!dirty || saveState === "saving" || newer !== null}
            >
              Save
            </Button>
            <Button loading={rendering} disabled={!postId || errorCount > 0 || dirty} onClick={() => void render()}>
              Render
            </Button>
          </div>
        </DocBar>
      )}

      {loading && (
        <div className="p-card">
          <Skeleton height={320} />
        </div>
      )}

      {failure && (
        <div className="p-card">
          {failure.gone ? (
            <div role="alert">
              <EmptyState
                title="That post no longer exists."
                action={
                  <div className="flex flex-wrap gap-tight">
                    <Button onClick={startNewPost}>New post</Button>
                    <Button variant="secondary" onClick={() => navigate("/posts")}>
                      Back to your posts
                    </Button>
                  </div>
                }
              />
            </div>
          ) : (
            <LoadError title="That post didn't open" reason={failure.reason} onRetry={retryLoad} />
          )}
        </div>
      )}

      {ready && newer && <ChangedElsewhere onLoad={() => loadNewer(newer)} onKeep={keepMine} />}

      {ready && phone && (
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

      {ready && !phone && (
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
            aria-label="Inspector"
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

      <LayoutEditor
        open={layoutSlide !== null}
        source={source}
        slideIndex={layoutSlide ?? 0}
        selection={selectedPath}
        theme={theme}
        uploadBaseUrl={previewCompileOptions().uploadBaseUrl}
        onChange={write}
        onRemove={remove}
        onSlideChange={setLayoutSlide}
        requestImage={requestImage}
        editOnOpen={layoutEditing}
        onClose={() => setLayoutSlide(null)}
      />

      <ImagePicker
        open={pickerOpen}
        onClose={() => {
          setPickerOpen(false);
          pendingImage.current = null;
          const waiting = imageRequest.current;
          imageRequest.current = null;
          waiting?.(null);
        }}
        onChoose={(ref) => {
          const waiting = imageRequest.current;
          if (waiting) {
            imageRequest.current = null;
            waiting(ref);
            return;
          }
          const path = pendingImage.current;
          pendingImage.current = null;
          if (path) write(setProp(sourceRef.current, path, "src", ref));
        }}
      />

      <LeaveDialog
        question={leaveQuestion}
        onStay={() => leavingRef.current?.stay()}
        onLeave={() => void leavingRef.current?.leaveAnyway()}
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
