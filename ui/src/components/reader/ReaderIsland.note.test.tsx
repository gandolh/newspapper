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
let savedItems: Set<number>;
let storedNotes: Map<number, string>;
let itemFails: boolean;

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
  savedItems = new Set([1, 2]);
  storedNotes = new Map();
  itemFails = false;
  vi.stubGlobal("fetch", async (input: unknown, init?: RequestInit) => {
    const url = new URL(String(input), "http://localhost");
    const id = Number(/(\d+)(\/save)?$/.exec(url.pathname)?.[1]);
    if (init?.method === "PATCH" || init?.method === "POST") {
      const { note } = JSON.parse(String(init.body)) as { note?: string };
      written.push({ path: url.pathname, note });
      if (init.method === "POST") {
        const stored = storedNotes.get(id);
        savedItems.add(id);
        storedNotes.set(id, stored ?? note ?? "");
        return json({ ...article({ id, note: stored ?? note ?? "" }), body: "" });
      }
      storedNotes.set(id, note ?? "");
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
      if (itemFails) return json({ error: "the database is busy" }, 500);
      return json({
        ...feedItem(id),
        saved: savedItems.has(id),
        guid: `https://harbour.test/${id}`,
        contentHtml: "<p>High water at six.</p>",
        contentText: "High water at six.",
        fetchedAt: DAY,
        readAt: DAY,
        articleId: savedItems.has(id) ? id : null,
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

async function openUnsaved(id: number): Promise<void> {
  savedItems.delete(id);
  const row = [...container.querySelectorAll("button")].find((b) => b.textContent.includes(`Tide table ${id}`))!;
  await act(async () => row.click());
  await until(() => button("Save to library")?.disabled === false && shows("High water at six."));
}

async function pressSave(): Promise<void> {
  await press("Save to library");
  await until(() => noteBox() !== null);
}

const submit = () => act(async () => noteBox()!.form!.requestSubmit());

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

const ALREADY = "This was already in your library, with a note. Yours is under it.";

describe("Save to library, for an item that was saved meanwhile", () => {
  const saveElsewhere = (id: number, note: string) => {
    savedItems.add(id);
    library = library.map((a) => (a.id === id ? { ...a, note } : a));
    storedNotes.set(id, note);
  };

  it("opens Edit note with the stored note", async () => {
    await openUnsaved(1);
    saveElsewhere(1, "first");
    await pressSave();
    await until(() => noteBox()?.value === "first");
    expect(noteBox()!.value).toBe("first");
    expect(button("Save note")).toBeDefined();
    expect(button("Edit note")).toBeDefined();
    expect(written).toEqual([]);
  });

  it("keeps the stored note and puts the typed one under it, then stores both", async () => {
    await openUnsaved(1);
    await pressSave();
    await type("second");
    saveElsewhere(1, "first");
    await submit();
    await until(() => shows(ALREADY));
    expect(shows(ALREADY)).toBe(true);
    expect(noteBox()!.value).toBe("first\n\nsecond");
    expect(storedNotes.get(1)).toBe("first");

    await press("Save note");
    await until(() => noteBox() === null);
    expect(storedNotes.get(1)).toBe("first\n\nsecond");
  });

  it("gives an article that has no note the typed one", async () => {
    await openUnsaved(1);
    await pressSave();
    await type("second");
    saveElsewhere(1, "");
    await submit();
    await until(() => noteBox() === null);
    expect(storedNotes.get(1)).toBe("second");
    expect(shows("Saved to library, with the note")).toBe(true);
  });

  it.each(["", "second"])("saves an item for the first time with the note %j", async (text) => {
    await openUnsaved(1);
    await pressSave();
    if (text) await type(text);
    await submit();
    await until(() => noteBox() === null);
    expect(written).toEqual([{ path: expect.stringMatching(/\/items\/1\/save$/), note: text || undefined }]);
    expect(button("Edit note")).toBeDefined();
  });

  it("opens the empty form when the question fails, and still keeps the stored note", async () => {
    await openUnsaved(1);
    saveElsewhere(1, "first");
    itemFails = true;
    await pressSave();
    expect(noteBox()!.value).toBe("");
    await type("second");
    await submit();
    await until(() => noteBox()?.value === "first\n\nsecond");
    expect(noteBox()!.value).toBe("first\n\nsecond");
    expect(storedNotes.get(1)).toBe("first");
  });

  async function saveAnswersLate(patch?: () => Response) {
    await openUnsaved(1);
    await pressSave();
    await type("second");
    saveElsewhere(1, "first");
    let release = () => {};
    const real = globalThis.fetch;
    vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method === "PATCH" && patch) return patch();
      if (init?.method === "POST") await new Promise<void>((resolve) => (release = resolve));
      return real(input, init);
    });
    await submit();
    await open(2);
    await act(async () => release());
  }

  it("puts a late note under the stored one, with no form over the item you read now", async () => {
    await saveAnswersLate();
    await until(() => shows("Yours is under it"));
    expect(noteBox()).toBeNull();
    expect(storedNotes.get(1)).toBe("first\n\nsecond");
  });

  it("says that a late note wasn't added when it can't be stored", async () => {
    await saveAnswersLate(() => json({ error: "the database is busy" }, 500));
    await until(() => shows("Yours wasn't added"));
    expect(noteBox()).toBeNull();
    expect(storedNotes.get(1)).toBe("first");
  });
});
