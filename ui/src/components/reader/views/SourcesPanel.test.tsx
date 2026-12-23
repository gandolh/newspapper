// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { SourcesPanel } from "./SourcesPanel";
import { ToastProvider } from "../../ui";
import type { Source } from "@/lib/types";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let sources: Source[];
let requests: string[];
let refreshed: string[];
let rejectWith: string | null;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

const source = (id: string, name: string, more: Partial<Source> = {}): Source => ({
  id,
  name,
  rss: `https://${name.length}.example/rss`,
  enabled: true,
  category: null,
  lastFetchedAt: null,
  lastError: null,
  ...more,
});

beforeEach(async () => {
  sources = [];
  requests = [];
  refreshed = [];
  rejectWith = null;
  vi.stubGlobal("fetch", async (input: unknown, init?: RequestInit) => {
    const { pathname } = new URL(String(input), "http://localhost");
    const method = init?.method ?? "GET";
    const body = typeof init?.body === "string" ? (JSON.parse(init.body) as Record<string, unknown>) : {};
    requests.push(`${method} ${pathname}`);
    if (pathname === "/api/reader/refresh") {
      const id = String(body["sourceId"]);
      refreshed.push(id);
      sources = sources.map((s) => (s.id === id ? { ...s, lastError: "404 Not Found" } : s));
      return new Response("event: done\ndata: {}\n\n");
    }
    if (method === "GET") return json(sources);
    if (rejectWith) return json({ error: rejectWith }, 409);
    if (method === "POST") {
      sources = [...sources, body as unknown as Source];
      return json(sources, 201);
    }
    const id = decodeURIComponent(pathname.split("/").at(-1)!);
    sources = sources.map((s) => (s.id === id ? { ...s, ...body } : s));
    return json(sources);
  });
});

afterEach(async () => {
  await act(async () => root?.unmount());
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
});

async function open(): Promise<void> {
  const container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () =>
    root!.render(
      <ToastProvider>
        <SourcesPanel />
      </ToastProvider>,
    ),
  );
}

async function settle(): Promise<void> {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 30));
  });
}

const field = (label: string) =>
  document.getElementById(
    [...document.querySelectorAll("label")].find((l) => l.textContent === label)!.htmlFor,
  ) as HTMLInputElement;

async function type(label: string, text: string): Promise<void> {
  const input = field(label);
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  await act(async () => {
    set.call(input, text);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

async function press(name: string): Promise<void> {
  const button = [...document.querySelectorAll("button")].filter((b) => b.textContent.trim() === name).at(-1)!;
  await act(async () => button.click());
  await settle();
}

const page = () => document.body.textContent;

describe("the id of a new feed", () => {
  beforeEach(async () => {
    await open();
    await press("Add first feed");
  });

  it("keeps the Romanian letters, without their marks", async () => {
    await type("Name", "Știri de probă");
    expect(field("ID").value).toBe("stiri-de-proba");
  });

  it("comes from the address's host when the name gives nothing", async () => {
    await type("Name", "Новости");
    await type("RSS URL", "https://www.novosti.example/rss");
    expect(field("ID").value).toBe("novosti-example");
  });

  it("refuses one typed with a slash, before asking the server", async () => {
    await type("Name", "Ziar");
    await type("RSS URL", "https://ziar.example/rss");
    await type("ID", "x/y");
    await press("Add source");
    expect(page()).toContain("Lower case letters, digits and dashes");
    expect(requests).toEqual(["GET /api/sources"]);
  });

  it("shows which feed has the address", async () => {
    rejectWith = "This feed is already in your list as Ziarul de probă.";
    await type("Name", "Ziar");
    await type("RSS URL", "https://ziar.example/rss");
    await press("Add source");
    const address = field("RSS URL");
    const described = document.getElementById(address.getAttribute("aria-describedby")!);
    expect(described?.textContent).toBe("This feed is already in your list as Ziarul de probă.");
  });
});

describe("after a feed is saved", () => {
  it("a new one is refreshed alone, and its row shows how it went", async () => {
    await open();
    await press("Add first feed");
    await type("Name", "Ziar");
    await type("RSS URL", "https://ziar.example/rss");
    await press("Add source");
    expect(refreshed).toEqual(["ziar"]);
    expect(page()).toContain("failing");
  });

  it("a changed address is fetched, a changed name is not", async () => {
    sources = [source("vechi", "Vechi")];
    await open();
    await press("Edit");
    await type("Name", "Alt nume");
    await press("Save changes");
    expect(refreshed).toEqual([]);
    await press("Edit");
    await type("RSS URL", "https://nou.example/rss");
    await press("Save changes");
    expect(refreshed).toEqual(["vechi"]);
  });

  it("a feed that is switched off is not fetched", async () => {
    sources = [source("oprit", "Oprit", { enabled: false })];
    await open();
    await press("Edit");
    await type("RSS URL", "https://nou.example/rss");
    await press("Save changes");
    expect(refreshed).toEqual([]);
  });
});

describe("an old id with a slash", () => {
  it("goes into the address encoded", async () => {
    sources = [source("x/y", "Vechi")];
    await open();
    await press("Edit");
    await press("Save changes");
    expect(requests).toContain("PUT /api/sources/x%2Fy");
  });
});
