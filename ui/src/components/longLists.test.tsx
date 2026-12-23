// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { ImagePicker } from "./editor/ImagePicker";
import { PostsIsland } from "./posts/PostsIsland";
import { LibraryPanel } from "./reader/views/LibraryPanel";
import { ToastProvider } from "./ui";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const DAY = "2026-12-01T10:00:00.000Z";

interface Kept {
  id: number;
  title: string;
  note: string;
}

type Answer = Response | Promise<Response>;

let root: Root | null = null;
let kept: Kept[];
let asked: string[];
let onAsk: (question: URLSearchParams, answer: () => Response) => Answer;
let onRender: () => Answer;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const failed = () => json({ error: "the database is busy" }, 500);
const rendered = () => new Response("event: done\ndata: {}\n\n", { status: 200 });

const post = ({ id, title }: Kept) => ({
  id,
  title,
  description: "",
  theme: "warm-industrial-1",
  status: "draft",
  keywords: [],
  createdAt: DAY,
  updatedAt: DAY,
  publishedAt: null,
});
const article = ({ id, title, note }: Kept) => ({
  id,
  sourceId: null,
  sourceName: "Harbour News",
  guid: `g${id}`,
  title,
  url: null,
  publishedAt: DAY,
  savedAt: DAY,
  excerpt: "",
  note,
});
const picture = ({ id, title }: Kept) => ({
  id,
  ref: `ref-${id}`,
  filename: title,
  width: 10,
  height: 10,
  bytes: 1,
  src: `ref-${id}`,
  url: `/uploads/ref-${id}`,
});

const POSTS = { path: "/api/posts", first: 100, row: post, field: "Search", page: <PostsIsland /> };
const LIBRARY = {
  path: "/api/articles",
  first: 100,
  row: article,
  field: "Search saved articles",
  page: (
    <ToastProvider>
      <LibraryPanel />
    </ToastProvider>
  ),
};
const PICTURES = {
  path: "/api/uploads",
  first: 200,
  row: picture,
  field: "",
  page: <ImagePicker open onClose={() => {}} onChoose={() => {}} />,
};
type List = Omit<typeof POSTS, "row" | "page"> & { row: (kept: Kept) => unknown; page: ReactNode };

const SERVER_CAP: Record<string, number> = { "/api/uploads": 500 };

function keep(count: number): void {
  kept = Array.from({ length: count }, (_, i) => ({ id: count - i, title: `Row ${count - i}.`, note: "" }));
}

function serve(list: List): void {
  vi.stubGlobal("fetch", async (input: unknown, init?: RequestInit) => {
    const url = new URL(String(input), "http://localhost");
    const id = Number(/\/(\d+)$/.exec(url.pathname)?.[1]);
    if (url.pathname.endsWith("/render")) return onRender();
    if (init?.method === "DELETE") {
      kept = kept.filter((k) => k.id !== id);
      return json({ ok: true });
    }
    if (init?.method === "PATCH") {
      const { note } = JSON.parse(String(init.body)) as { note: string };
      kept = kept.map((k) => (k.id === id ? { ...k, note } : k));
      return json(article(kept.find((k) => k.id === id)!));
    }
    if (!url.pathname.endsWith(list.path)) return json([]);
    asked.push(url.searchParams.toString());
    const search = url.searchParams.get("search") ?? "";
    const limit = Math.min(Number(url.searchParams.get("limit") ?? 100), SERVER_CAP[list.path] ?? Infinity);
    const answer = json(
      kept
        .filter((k) => k.title.includes(search))
        .slice(0, limit)
        .map(list.row),
    );
    return onAsk(url.searchParams, () => answer);
  });
}

async function open(list: List): Promise<void> {
  serve(list);
  const container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root!.render(list.page));
}

beforeEach(() => {
  asked = [];
  onAsk = (_question, answer) => answer();
  onRender = rendered;
});

afterEach(async () => {
  await act(async () => root?.unmount());
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
});

async function pause(ms: number): Promise<void> {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, ms));
  });
}

async function until(done: () => boolean): Promise<void> {
  for (let i = 0; i < 150 && !done(); i++) await pause(20);
}

const shows = (text: string) => document.body.textContent.includes(text);
const buttons = (name: string) =>
  [...document.querySelectorAll("button")].filter((b) => b.textContent.trim() === name && !b.disabled);
const loadMore = () => buttons("Load more")[0];
const rowCount = () => (document.body.textContent.match(/Row \d+\./g) ?? []).length;

async function press(button: HTMLButtonElement | undefined): Promise<void> {
  await act(async () => {
    button!.focus();
    button!.click();
  });
}

async function type(list: List, text: string): Promise<void> {
  const label = [...document.querySelectorAll("label")].find((l) => l.textContent === list.field);
  const field = label
    ? (document.getElementById(label.htmlFor) as HTMLInputElement)
    : document.querySelector<HTMLInputElement>(`input[aria-label="${list.field}"]`)!;
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  await act(async () => {
    field.focus();
    set.call(field, text);
    field.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

function holdAnswer(when: (question: URLSearchParams) => boolean) {
  const held: { answer: () => void } = { answer: () => {} };
  onAsk = (question, answer) =>
    when(question) ? new Promise((resolve) => (held.answer = () => resolve(answer()))) : answer();
  return held;
}

describe.each([
  { name: "Posts", list: POSTS, total: 230 },
  { name: "the library", list: LIBRARY, total: 230 },
  { name: "the image picker", list: PICTURES, total: 330 },
])("Load more in $name", ({ list, total }) => {
  it("reaches the last one, a hundred at a time, on the same rows and with the focus kept", async () => {
    keep(total);
    await open(list);
    await until(() => rowCount() === list.first);
    expect(rowCount()).toBe(list.first);
    expect(shows("Row 1.")).toBe(false);
    const newest = [...document.querySelectorAll("*")].find(
      (e) => !e.children.length && e.textContent === `Row ${total}.`,
    );
    const button = loadMore()!;

    await press(button);
    await until(() => rowCount() === list.first + 100);
    expect(rowCount()).toBe(list.first + 100);
    expect(newest?.isConnected).toBe(true);
    expect(document.activeElement).toBe(button);

    await press(button);
    await until(() => rowCount() === total);
    expect(rowCount()).toBe(total);
    expect(shows("Row 1.")).toBe(true);
    expect(loadMore()).toBeUndefined();
    expect(document.activeElement?.textContent).toBe(`End of the list · ${total} loaded`);
    expect(asked).toEqual([list.first + 1, list.first + 101, list.first + 201].map((limit) => `limit=${limit}`));
  });

  it("offers no more and says nothing when the first answer is everything", async () => {
    keep(list.first);
    await open(list);
    await until(() => rowCount() === list.first);
    expect(rowCount()).toBe(list.first);
    expect(loadMore()).toBeUndefined();
    expect(shows("End of the list")).toBe(false);
  });

  it("a press that fails keeps the rows, says why and offers it again", async () => {
    keep(total);
    await open(list);
    await until(() => loadMore() !== undefined);
    const button = loadMore()!;

    onAsk = failed;
    await press(button);
    await until(() => document.querySelector('[role="alert"], [role="alertdialog"]') !== null);
    expect(document.body.textContent).toMatch(/the database is busy|Failed to load the library/);
    expect(rowCount()).toBe(list.first);
    expect(loadMore()).toBe(button);
    expect(document.activeElement).toBe(button);

    onAsk = (_question, answer) => answer();
    await press(button);
    await until(() => rowCount() === list.first + 100);
    expect(rowCount()).toBe(list.first + 100);
  });
});

describe("the image picker when the first load fails", () => {
  it("says why instead of No uploads yet, and Refresh loads the pictures", async () => {
    keep(3);
    onAsk = failed;
    await open(PICTURES);
    await until(() => shows("the database is busy"));
    expect(shows("the database is busy")).toBe(true);
    expect(shows("No uploads yet")).toBe(false);

    onAsk = (_question, answer) => answer();
    await press(buttons("Refresh")[0]);
    await until(() => rowCount() === 3);
    expect(rowCount()).toBe(3);
    expect(shows("the database is busy")).toBe(false);
  });
});

describe("the end of the image picker's list", () => {
  it("says that only the newest 500 are shown when the server gives no more than that", async () => {
    keep(620);
    await open(PICTURES);
    for (const count of [300, 400, 500]) {
      await until(() => loadMore() !== undefined);
      await press(loadMore());
      await until(() => rowCount() === count);
    }
    expect(rowCount()).toBe(500);
    expect(loadMore()).toBeUndefined();
    expect(shows("The newest 500 are shown")).toBe(true);
    expect(shows("End of the list")).toBe(false);
  });
});

describe.each([
  { name: "Posts", list: POSTS },
  { name: "the library", list: LIBRARY },
])("the search in $name", ({ list }) => {
  const words = ["bus", "bug", "tram"];
  beforeEach(() => {
    kept = Array.from({ length: 390 }, (_, i) => ({ id: 390 - i, title: `${words[i % 3]} Row ${390 - i}.`, note: "" }));
  });

  it("a slow answer to bu never shows once the box says bug", async () => {
    await open(list);
    await until(() => rowCount() === 100);
    const slow = holdAnswer((question) => question.get("search") === "bu");
    await type(list, "bu");
    await until(() => asked.some((question) => question.includes("search=bu")));
    await type(list, "bug");
    await act(async () => slow.answer());
    await pause(20);
    expect(asked.some((question) => question.includes("search=bug"))).toBe(false);
    expect(shows("bus") && !shows("tram")).toBe(false);

    await until(() => !shows("bus") && shows("bug"));
    expect(shows("bus")).toBe(false);
    expect(shows("tram")).toBe(false);
    expect(rowCount()).toBe(100);
  });

  it("a longer list still on its way does not replace the answer to a search typed since", async () => {
    await open(list);
    await until(() => loadMore() !== undefined);
    const slow = holdAnswer((question) => question.get("limit") === "201" && !question.has("search"));
    await press(loadMore());
    await type(list, "bug");
    await until(() => !shows("tram") && shows("bug"));
    await act(async () => slow.answer());
    await pause(20);
    expect(shows("tram")).toBe(false);
    expect(rowCount()).toBe(100);

    await press(loadMore());
    await until(() => rowCount() === 130);
    expect(rowCount()).toBe(130);
  });

  it("asks once, after the last letter", async () => {
    await open(list);
    await until(() => rowCount() === 100);
    asked = [];
    for (const text of ["b", "bu", "bug"]) {
      await type(list, text);
      await pause(30);
    }
    await until(() => !shows("tram") && shows("bug"));
    expect(asked).toEqual(["search=bug&limit=101"]);
  });
});

describe("Posts while a render runs", () => {
  it("a render that ends asks for what the box says now, not for what it said at the press", async () => {
    kept = ["bug", "tram"].map((title, i) => ({ id: i + 1, title: `${title} Row ${i + 1}.`, note: "" }));
    await open(POSTS);
    await until(() => rowCount() === 2);
    let end = () => {};
    onRender = () => new Promise((resolve) => (end = () => resolve(rendered())));
    await press(buttons("Render")[0]);
    await type(POSTS, "bug");
    await until(() => rowCount() === 1);
    asked = [];
    await act(async () => end());
    await until(() => asked.length > 0);
    await pause(20);
    expect(asked).toEqual(["search=bug&limit=101"]);
    expect(shows("tram Row")).toBe(false);
  });

  it("a render that ends keeps the longer list", async () => {
    keep(130);
    await open(POSTS);
    await until(() => loadMore() !== undefined);
    await press(loadMore());
    await until(() => rowCount() === 130);
    asked = [];
    await press(buttons("Render")[0]);
    await until(() => asked.length > 0 && buttons("Render").length === 130);
    expect(asked).toEqual(["limit=201"]);
    expect(buttons("Render")).toHaveLength(130);
  });
});

describe("the library while a longer list is on its way", () => {
  let slow: { answer: () => void };

  beforeEach(async () => {
    keep(130);
    await open(LIBRARY);
    await until(() => loadMore() !== undefined);
    let first = true;
    slow = holdAnswer((question) => question.get("limit") === "201" && first && !(first = false));
    await press(loadMore());
  });

  it("a note saved meanwhile is not replaced by the older one", async () => {
    await press(buttons("Add note")[0]);
    const box = document.querySelector("textarea")!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(box, "For slide two");
      box.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await press(buttons("Save note")[0]);
    await until(() => shows("For slide two"));
    await act(async () => slow.answer());
    await until(() => rowCount() === 130);
    expect(rowCount()).toBe(130);
    expect(document.querySelector("textarea")).toBeNull();
    expect(shows("For slide two")).toBe(true);
  });

  it("an article deleted meanwhile does not come back, and none is skipped", async () => {
    await press(buttons("Delete")[0]);
    await press(buttons("Delete").at(-1));
    await until(() => !kept.some((k) => k.id === 130));
    await act(async () => slow.answer());
    await until(() => rowCount() === 129);
    expect(rowCount()).toBe(129);
    expect(shows("Row 130.")).toBe(false);
    expect(shows("Row 30.")).toBe(true);
    expect(shows("Row 1.")).toBe(true);
  });
});
