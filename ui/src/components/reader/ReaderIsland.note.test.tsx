// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { ReaderIsland } from "./ReaderIsland";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const NOTE = "The quote for slide two";
const DAY = "2026-12-01T10:00:00.000Z";

let root: Root | null = null;
let container: HTMLDivElement;
let library: { id: number; note: string }[];
let answerArticle: (id: number) => Promise<Response>;
let written: { path: string; note: unknown }[];

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

const article = ({ id, note }: { id: number; note: string }) => ({
  id,
  sourceId: "harbour",
  sourceName: "Harbour News",
  guid: `https://harbour.test/${id}`,
  title: `Tide table ${id}`,
  url: `https://harbour.test/${id}`,
  publishedAt: DAY,
  savedAt: DAY,
  note,
});

const feedItem = (id: number) => ({
  id,
  sourceId: "harbour",
  sourceName: "Harbour News",
  title: `Tide table ${id}`,
  url: `https://harbour.test/${id}`,
  author: null,
  publishedAt: DAY,
  sortAt: DAY,
  read: true,
  saved: true,
});

const savedInTheLibrary = async (id: number) => {
  const found = library.find((a) => a.id === id);
  return found ? json({ ...article(found), body: "" }) : json({ error: `Article ${id} not found` }, 404);
};

beforeEach(async () => {
  library = Array.from({ length: 101 }, (_, i) => ({ id: 101 - i, note: i === 100 ? NOTE : "" }));
  answerArticle = savedInTheLibrary;
  written = [];
  vi.stubGlobal("fetch", async (input: unknown, init?: RequestInit) => {
    const url = new URL(String(input), "http://localhost");
    const id = Number(/(\d+)(\/save)?$/.exec(url.pathname)?.[1]);
    if (init?.method === "PATCH" || init?.method === "POST") {
      const { note } = JSON.parse(String(init.body)) as { note?: string };
      written.push({ path: url.pathname, note });
      return json({ ...article({ id, note: note ?? "" }), body: "" });
    }
    if (url.pathname.endsWith("/api/sources")) {
      return json([{ id: "harbour", name: "Harbour News", rss: "https://harbour.test/rss", enabled: true }]);
    }
    if (url.pathname.endsWith("/api/reader/counts")) return json({ unread: 0, all: 2, unreadBySource: { harbour: 0 } });
    if (url.pathname.endsWith("/api/reader/items")) {
      return json({ items: [1, 2].map((n) => ({ ...feedItem(n), excerpt: "" })), nextCursor: null });
    }
    if (url.pathname.includes("/api/reader/items/")) {
      return json({
        ...feedItem(id),
        guid: `https://harbour.test/${id}`,
        contentHtml: "<p>High water at six.</p>",
        contentText: "High water at six.",
        fetchedAt: DAY,
        readAt: DAY,
        articleId: id,
      });
    }
    if (url.pathname.endsWith("/api/articles")) {
      return json(library.slice(0, 100).map((a) => ({ ...article(a), excerpt: "" })));
    }
    if (url.pathname.includes("/api/articles/")) return answerArticle(id);
    throw new Error(`Unexpected request: ${url.pathname}`);
  });
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root!.render(<ReaderIsland />));
});

afterEach(async () => {
  await act(async () => root?.unmount());
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
});

async function until(done: () => boolean): Promise<void> {
  for (let i = 0; i < 100 && !done(); i++) await pause(20);
}

async function pause(ms: number): Promise<void> {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, ms));
  });
}

const button = (name: string) =>
  [...container.querySelectorAll("button")].find((b) => b.textContent.trim() === name) as HTMLButtonElement;
const noteBox = () => container.querySelector<HTMLTextAreaElement>("#reader-note");
const shows = (text: string) => document.body.textContent.includes(text);
const press = (name: string) => act(async () => button(name).click());

async function open(id: number): Promise<void> {
  const row = [...container.querySelectorAll("button")].find((b) => b.textContent.includes(`Tide table ${id}`))!;
  await act(async () => row.click());
  await until(() => button("Edit note")?.disabled === false && shows("High water at six."));
}

async function type(text: string): Promise<void> {
  const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!;
  await act(async () => {
    set.call(noteBox(), text);
    noteBox()!.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

describe("Edit note in the Reader", () => {
  it("shows the note of the oldest of 101 saved articles of one source", async () => {
    await open(1);
    await press("Edit note");
    await until(() => noteBox() !== null);
    expect(noteBox()!.value).toBe(NOTE);
    expect(button("Save note")).toBeDefined();
    expect(button("Save to library")).toBeUndefined();
  });

  it("offers to save the item again when its article was deleted", async () => {
    library = [];
    await open(1);
    await press("Edit note");
    await until(() => noteBox() !== null);
    expect(noteBox()!.value).toBe("");
    expect(button("Edit note")).toBeUndefined();
    expect(shows("Note (optional)")).toBe(true);
  });

  it.each([
    ["the server fails", async () => json({ error: "the database is busy" }, 500), "the database is busy"],
    ["the server can't be reached", async () => Promise.reject(new TypeError("Failed to fetch")), "Failed to fetch"],
  ])("opens no box to type in when %s, and keeps the item saved", async (_case, answer, reason) => {
    answerArticle = answer;
    await open(1);
    await press("Edit note");
    await until(() => shows(reason));
    expect(shows(reason)).toBe(true);
    expect(noteBox()).toBeNull();

    answerArticle = savedInTheLibrary;
    await press("Edit note");
    await until(() => noteBox() !== null);
    expect(noteBox()!.value).toBe(NOTE);
  });

  it("a late answer does not replace what was typed since", async () => {
    let answerFirst = () => {};
    answerArticle = (id) => new Promise((resolve) => (answerFirst = () => void savedInTheLibrary(id).then(resolve)));
    await open(1);
    await press("Edit note");
    await press("Cancel");

    answerArticle = savedInTheLibrary;
    await press("Edit note");
    await until(() => noteBox() !== null);
    await type("A better quote");
    await act(async () => answerFirst());
    await pause(20);
    expect(noteBox()!.value).toBe("A better quote");

    await press("Save note");
    await until(() => written.length > 0);
    expect(written).toEqual([{ path: expect.stringMatching(/\/api\/articles\/1$/), note: "A better quote" }]);
  });

  it("a failure for the item before does not close the note of the one you read now", async () => {
    const answers: (() => void)[] = [];
    answerArticle = (id) =>
      new Promise((resolve) => {
        answers.push(() =>
          id === 1 ? resolve(json({ error: "the database is busy" }, 500)) : void savedInTheLibrary(id).then(resolve),
        );
      });
    library = library.map((a) => (a.id === 2 ? { ...a, note: "For the caption" } : a));
    await open(1);
    await press("Edit note");
    await open(2);
    await press("Edit note");

    await act(async () => answers[0]!());
    await pause(20);
    expect(shows("the database is busy")).toBe(false);
    await act(async () => answers[1]!());
    await until(() => noteBox() !== null);
    expect(noteBox()?.value).toBe("For the caption");
  });
});
