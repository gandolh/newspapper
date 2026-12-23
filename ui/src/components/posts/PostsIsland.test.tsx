// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { PostsIsland } from "./PostsIsland";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(async () => {
  await act(async () => root?.unmount());
  container?.remove();
  root = null;
  container = null;
  vi.unstubAllGlobals();
});

const post = {
  id: 3,
  title: "Fares go up",
  description: "",
  theme: "warm-industrial-1",
  status: "draft",
  keywords: [],
  createdAt: "2026-12-01T10:00:00.000Z",
  updatedAt: "2026-12-02T10:00:00.000Z",
  publishedAt: null,
};

const json = (body: unknown) =>
  new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });

function serveOnePost(render: { current: boolean }): void {
  const row = { ...render, id: 9, postId: 3, slideCount: 3, optimized: false, createdAt: "2026-12-01T10:00:00.000Z" };
  vi.stubGlobal("fetch", async (input: unknown) => {
    const url = String(input);
    if (url.endsWith("/api/posts/3/render")) {
      row.current = true;
      return new Response("event: done\ndata: {}\n\n", { status: 200 });
    }
    if (url.includes("/api/renders")) return json([{ ...row, files: ["/output/x/slide-01.jpg"], thumb: null }]);
    if (url.includes("/api/posts")) return json([post]);
    throw new Error(`Unexpected request: ${url}`);
  });
}

async function until(done: () => boolean): Promise<void> {
  for (let i = 0; i < 200 && !done(); i++) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
  }
}

async function openPosts(): Promise<void> {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root!.render(<PostsIsland />));
  await until(() => container!.textContent.includes("3 slides"));
}

const button = (name: string) =>
  [...container!.querySelectorAll("button")].find((b) => b.textContent.trim() === name) as HTMLButtonElement;

const NOTE = "Edited since the render";
const render = {
  id: 9,
  postId: 3,
  slideCount: 3,
  optimized: false,
  current: true,
  createdAt: "2026-12-01T10:00:00.000Z",
};

describe("a card on Posts", () => {
  it("says that the post was edited since its render, and Publish waits for the next render", async () => {
    serveOnePost({ current: false });
    await openPosts();
    expect(container!.textContent).toContain(NOTE);
    expect(button("Publish").disabled).toBe(true);
    expect(button("Export ZIP").disabled).toBe(false);

    await act(async () => button("Render").click());
    await until(() => !button("Publish").disabled);
    expect(button("Publish").disabled).toBe(false);
    expect(container!.textContent).not.toContain(NOTE);
  }, 15_000);

  it("offers Publish and no note when the render has the text the post has", async () => {
    serveOnePost({ current: true });
    await openPosts();
    expect(container!.textContent).not.toContain(NOTE);
    expect(button("Publish").disabled).toBe(false);
  }, 15_000);
});

async function mount(): Promise<void> {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root!.render(<PostsIsland />));
}

const shows = (text: string) => document.body.textContent.includes(text);

async function type(label: string, value: string): Promise<void> {
  const input = [...container!.querySelectorAll("label")].find((l) => l.textContent === label)!;
  const field = document.getElementById(input.htmlFor) as HTMLInputElement;
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  await act(async () => {
    set.call(field, value);
    field.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

const failed = (error: string) =>
  new Response(JSON.stringify({ error }), { status: 500, headers: { "content-type": "application/json" } });

function serve(state: { posts: boolean; renders: boolean; rows?: unknown[] }): void {
  const row = { id: 9, postId: 3, slideCount: 3, optimized: false, current: true, createdAt: post.createdAt };
  vi.stubGlobal("fetch", async (input: unknown) => {
    const url = String(input);
    if (url.includes("/api/renders")) {
      return state.renders ? json([{ ...row, files: ["/output/x/slide-01.jpg"], thumb: null }]) : failed("no renders");
    }
    if (url.includes("/api/keywords")) return json([]);
    return state.posts ? json(state.rows ?? [post]) : failed("the database is busy");
  });
}

describe("Posts when a load fails", () => {
  it("shows an error instead of No posts yet after a failed first load, and Try again loads them", async () => {
    const state = { posts: false, renders: true };
    serve(state);
    await mount();
    await until(() => shows("Your posts didn't load"));
    expect(shows("the database is busy")).toBe(true);
    expect(shows("No posts yet")).toBe(false);

    state.posts = true;
    await act(async () => button("Try again").click());
    await until(() => shows("Fares go up"));
    expect(shows("Fares go up")).toBe(true);
    expect(shows("Your posts didn't load")).toBe(false);
  });

  it("keeps the list and says why in the corner when a later load fails", async () => {
    const state = { posts: true, renders: true };
    serve(state);
    await openPosts();

    state.posts = false;
    state.renders = false;
    await type("Search", "fares");
    await until(() => shows("the database is busy"));
    expect(shows("Fares go up")).toBe(true);
    expect(shows("3 slides")).toBe(true);
    expect(button("Export ZIP").disabled).toBe(false);
  });

  it("does not say No posts yet when the kept list was empty and the next load fails", async () => {
    const state = { posts: true, renders: true, rows: [] as unknown[] };
    serve(state);
    await mount();
    await until(() => shows("No posts yet"));

    state.posts = false;
    await type("Search", "fares");
    await until(() => shows("Your posts didn't load"));
    expect(shows("Nothing matches")).toBe(false);
    expect(shows("No posts yet")).toBe(false);
  });

  it("shows the posts with an unknown render state when only the renders failed", async () => {
    serve({ posts: true, renders: false });
    await mount();
    await until(() => shows("Fares go up"));
    expect(shows("Render unknown")).toBe(true);
    expect(shows("Not rendered")).toBe(false);
    expect(shows("no renders")).toBe(true);
    expect(button("Export ZIP").disabled).toBe(true);
    expect(button("Publish").disabled).toBe(true);
  });
});

describe("the keyword chips", () => {
  function serve(keywords: () => Response): void {
    vi.stubGlobal("fetch", async (input: unknown) => {
      const url = String(input);
      if (url.includes("/api/keywords")) return keywords();
      if (url.includes("/api/renders")) return json([{ ...render, files: [], thumb: null }]);
      if (url.includes("keyword=gone")) return json([]);
      if (url.includes("/api/posts")) return json([post]);
      throw new Error(`Unexpected request: ${url}`);
    });
  }

  it("has a chip for a keyword no post on the screen has, and keeps the chosen one when its last post is gone", async () => {
    let names = ["gone", "old"];
    serve(() => json(names));
    await openPosts();
    await until(() => Boolean(button("old")));
    expect(button("old")).toBeTruthy();

    names = ["old"];
    await act(async () => button("gone").click());
    await until(() => container!.textContent.includes("Nothing matches"));
    expect(button("gone")).toBeTruthy();
  }, 15_000);

  it("shows the list and says nothing when the keywords don't load", async () => {
    serve(() => new Response("{}", { status: 500 }));
    await openPosts();
    expect(container!.textContent).toContain("Fares go up");
    expect(document.body.textContent).not.toContain("Couldn't");
  }, 15_000);
});
