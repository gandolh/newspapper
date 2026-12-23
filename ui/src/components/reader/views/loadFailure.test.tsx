// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { ToastProvider } from "../../ui";
import { LibraryPanel } from "./LibraryPanel";
import { SourcesPanel } from "./SourcesPanel";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(async () => {
  await act(async () => root?.unmount());
  container?.remove();
  document.body.innerHTML = "";
  root = null;
  container = null;
  vi.unstubAllGlobals();
});

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const failed = () => json({ error: "the database is busy" }, 500);

const article = (title: string) => ({
  id: title.length,
  sourceId: null,
  sourceName: "Harbour",
  title,
  url: "",
  publishedAt: null,
  excerpt: "",
  note: "",
});

async function mount(panel: ReactNode): Promise<void> {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root!.render(<ToastProvider>{panel}</ToastProvider>));
}

async function until(done: () => boolean): Promise<void> {
  for (let i = 0; i < 100 && !done(); i++) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
  }
}

const shows = (text: string) => document.body.textContent.includes(text);
const tryAgain = () => [...container!.querySelectorAll("button")].find((b) => b.textContent.trim() === "Try again")!;

async function search(value: string): Promise<void> {
  const field = container!.querySelector<HTMLInputElement>('input[aria-label="Search saved articles"]')!;
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  await act(async () => {
    set.call(field, value);
    field.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

describe("the library when a load fails", () => {
  it("shows an error instead of Nothing saved yet, and Try again loads it", async () => {
    const state = { up: false };
    vi.stubGlobal("fetch", async (input: unknown) => {
      if (String(input).includes("/api/sources")) return json([]);
      return state.up ? json([article("Night trams")]) : failed();
    });
    await mount(<LibraryPanel />);
    await until(() => shows("The library didn't load"));
    expect(shows("Nothing saved yet")).toBe(false);

    state.up = true;
    await act(async () => tryAgain().click());
    await until(() => shows("Night trams"));
    expect(shows("Night trams")).toBe(true);
  });

  it("keeps the list and says so in the corner when a later load fails", async () => {
    const state = { up: true, asked: 0 };
    vi.stubGlobal("fetch", async (input: unknown) => {
      if (String(input).includes("/api/sources")) return json([]);
      state.asked += 1;
      return state.up ? json([article("Night trams")]) : failed();
    });
    await mount(<LibraryPanel />);
    await until(() => shows("Night trams"));

    state.up = false;
    await search("tram");
    await until(() => shows("Failed to load the library"));
    expect(shows("Night trams")).toBe(true);
    expect(shows("Nothing saved yet")).toBe(false);
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 200));
    });
    expect(state.asked).toBe(2);
  });

  it("lets only the newest request write the list", async () => {
    let answerFirst: (response: Response) => void = () => undefined;
    vi.stubGlobal("fetch", async (input: unknown) => {
      const url = String(input);
      if (url.includes("/api/sources")) return json([]);
      if (url.includes("search=tram")) return json([article("Newer list")]);
      return new Promise<Response>((resolve) => (answerFirst = resolve));
    });
    await mount(<LibraryPanel />);
    await search("tram");
    await until(() => shows("Newer list"));

    await act(async () => answerFirst(json([article("Older list")])));
    await until(() => shows("Older list"));
    expect(shows("Older list")).toBe(false);
    expect(shows("Newer list")).toBe(true);
  });
});

describe("the sources when the first load fails", () => {
  it("shows an error instead of No sources yet, and Try again loads them", async () => {
    const state = { up: false };
    vi.stubGlobal("fetch", async () =>
      state.up
        ? json([{ id: "harbour", name: "Harbour News", rss: "https://example.test/rss", enabled: true }])
        : failed(),
    );
    await mount(<SourcesPanel />);
    await until(() => shows("Your sources didn't load"));
    expect(shows("No sources yet")).toBe(false);

    state.up = true;
    await act(async () => tryAgain().click());
    await until(() => shows("Harbour News"));
    expect(shows("Harbour News")).toBe(true);
  });
});
