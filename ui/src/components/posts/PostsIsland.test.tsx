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
