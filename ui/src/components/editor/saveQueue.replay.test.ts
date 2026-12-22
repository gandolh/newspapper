// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { EditorIsland } from "./EditorIsland";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const AUTOSAVE_MS = 1_000;
const TEN_MINUTES_MS = 600_000;

type Answer = "arrives" | "is lost" | "server is down" | "session has ended";

const wzd = (words: string) => `<head><title>T</title></head><body><Slide><Text>${words}</Text></Slide></body>`;

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

function fakeServer(stored: string[]) {
  const posts = new Map(stored.map((markup, i) => [i + 1, markup]));
  const named = new Map<string, number>();
  const server = { posts, answer: "arrives" as Answer, saves: 0 };

  function save(path: string, method: string, body: { markup: string; key?: string }): Response {
    const id =
      method === "PUT"
        ? Number(path.split("/").at(-1))
        : (named.get(body.key ?? "") ?? Math.max(0, ...posts.keys()) + 1);
    if (body.key) named.set(body.key, id);
    posts.set(id, body.markup);
    return json(method === "PUT" ? 200 : 201, { id, markup: body.markup, theme: "t" });
  }

  vi.stubGlobal("fetch", async (input: string, init: RequestInit = {}) => {
    const path = new URL(input, "http://localhost").pathname;
    const method = init.method ?? "GET";
    if (method === "GET") {
      if (path === "/api/settings") return json(200, { defaultTheme: "t" });
      if (path === "/api/themes") return json(200, []);
      return json(200, { id: 1, markup: posts.get(1), theme: "t" });
    }
    server.saves += 1;
    if (server.answer === "session has ended") return json(401, { error: "unauthorized" });
    if (server.answer === "server is down") throw new TypeError("Failed to fetch");
    const response = save(path, method, JSON.parse(String(init.body)) as { markup: string; key?: string });
    if (server.answer === "is lost") throw new TypeError("Failed to fetch");
    return response;
  });
  return server;
}

let root: Root;
let container: HTMLDivElement;
let leftFor: string[];

beforeEach(() => {
  vi.useFakeTimers();
  leftFor = [];
  vi.spyOn(window.location, "assign").mockImplementation((url) => void leftFor.push(String(url)));
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.history.replaceState({}, "", "/");
});

const wait = (ms: number) => act(async () => vi.advanceTimersByTimeAsync(ms));

async function openEditor(url: string): Promise<void> {
  window.history.replaceState({}, "", url);
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root.render(createElement(EditorIsland)));
  await wait(0);
}

const source = () => container.querySelector<HTMLTextAreaElement>('[aria-label="Wizard markup"]')!;

const button = (name: string) => [...container.querySelectorAll("button")].find((b) => b.textContent === name)!;

async function type(markup: string): Promise<void> {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(source(), markup);
    source().dispatchEvent(new Event("input", { bubbles: true }));
  });
}

describe("the answer to the first save of a post is lost", () => {
  let posts: string[] = [];

  it("the bar says that the save failed, and the next edit saves again", async () => {
    const server = fakeServer([]);
    await openEditor("/");
    server.answer = "is lost";
    await type(wzd("one"));
    await wait(AUTOSAVE_MS);
    expect(server.saves).toBe(1);
    expect(container.textContent).toContain("Save failed");

    server.answer = "arrives";
    await type(wzd("two"));
    await wait(AUTOSAVE_MS);
    expect(server.saves).toBe(2);
    expect(container.textContent).toContain("Saved");
    posts = [...server.posts.values()];
  });

  it("the post that was written once exists once", () => {
    expect(posts).toEqual([wzd("two")]);
  });
});

describe("a save fails while the server is down", () => {
  let stored: string | undefined;

  it("the bar says so", async () => {
    const server = fakeServer([wzd("one")]);
    await openEditor("/?post=1");
    server.answer = "server is down";
    await type(wzd("two"));
    await wait(AUTOSAVE_MS);
    expect(server.saves).toBe(1);
    expect(container.textContent).toContain("Save failed");

    server.answer = "arrives";
    await wait(TEN_MINUTES_MS);
    expect(source().value).toBe(wzd("two"));
    stored = server.posts.get(1);
  });

  it("the text is saved once the server is back, with no other edit", () => {
    expect(stored).toBe(wzd("two"));
  });
});

describe("a failed save is tried again by itself", () => {
  const toasts = () => document.body.textContent.split("Could not save this post.").length - 1;

  async function failOnce() {
    const server = fakeServer([wzd("one")]);
    await openEditor("/?post=1");
    server.answer = "server is down";
    await type(wzd("two"));
    await wait(AUTOSAVE_MS);
    return server;
  }

  it("says that the save failed once, not at each try", async () => {
    const server = await failOnce();
    const said = toasts();
    expect(said).toBeGreaterThan(0);
    await wait(16_000);
    expect(server.saves).toBe(3);
    expect(toasts()).toBeLessThanOrEqual(said);
    expect(container.textContent).toContain("Save failed");
  });

  it.each([
    ["the browser is online again", () => window.dispatchEvent(new Event("online"))],
    ["the page is looked at again", () => document.dispatchEvent(new Event("visibilitychange"))],
  ])("tries at once when %s", async (_name, happen) => {
    const server = await failOnce();
    server.answer = "arrives";
    await act(async () => void happen());
    await wait(0);
    expect(server.posts.get(1)).toBe(wzd("two"));
    expect(container.textContent).toContain("Saved");
  });

  it("leaves a new edit to its own timer", async () => {
    const server = await failOnce();
    await wait(4_500);
    await type(wzd("three"));
    await wait(600);
    expect(server.saves).toBe(1);
    await wait(AUTOSAVE_MS);
    expect(server.saves).toBe(2);
  });

  it("stops once the editor is left", async () => {
    const server = await failOnce();
    await act(async () => root.unmount());
    await wait(TEN_MINUTES_MS);
    expect(server.saves).toBe(1);
  });
});

describe("a save is refused because the session has ended", () => {
  let destinations: string[] = [];

  it("the text is not stored", async () => {
    const server = fakeServer([wzd("one")]);
    await openEditor("/?post=1");
    server.answer = "session has ended";
    await type(wzd("two"));
    await wait(AUTOSAVE_MS);
    expect(server.saves).toBe(1);
    expect(server.posts.get(1)).toBe(wzd("one"));
    destinations = [...leftFor];
  });

  it("the editor stays open with the text in it", () => {
    expect(destinations).toEqual([]);
  });

  it("says why, and stores the text with the next save after signing in in another tab", async () => {
    const server = fakeServer([wzd("one")]);
    await openEditor("/?post=1");
    server.answer = "session has ended";
    await type(wzd("two"));
    await wait(AUTOSAVE_MS);
    expect(source().value).toBe(wzd("two"));
    expect(container.textContent).toContain("Signed out, not saved");
    const link = [...container.querySelectorAll("a")].find((a) => a.textContent === "Sign in")!;
    expect(link.getAttribute("href")).toMatch(/\/login$/);
    expect(link.target).toBe("_blank");
    expect(document.body.textContent).not.toContain("unauthorized");

    server.answer = "arrives";
    await act(async () => button("Save").click());
    await wait(0);
    expect(server.posts.get(1)).toBe(wzd("two"));
    expect(container.textContent).not.toContain("Signed out");
  });
});
