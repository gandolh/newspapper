// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("../../proofSheet", () => ({ default: null }));
vi.mock("../posts/PostsIsland", () => ({ PostsIsland: () => createElement("p", {}, "The posts page") }));
vi.mock("../reader/ReaderIsland", () => ({ ReaderIsland: () => null }));
vi.mock("../settings/SettingsIsland", () => ({ SettingsIsland: () => null }));

const MARKUP = "<head><title>Kept</title></head><body><Slide><Text>kept words</Text></Slide></body>";
const LONGER_THAN_AUTOSAVE_MS = 3_000;

type Answer = "the post" | "a 500" | "a 404" | "a 401" | "no connection";

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

function fakeServer(answer: Answer) {
  const server = { answer, reads: 0, writes: [] as string[] };
  vi.stubGlobal("fetch", async (input: string, init: RequestInit = {}) => {
    const path = new URL(input, "http://localhost").pathname;
    const method = init.method ?? "GET";
    if (method !== "GET") {
      server.writes.push(`${method} ${path}`);
      return json(201, { id: 7, markup: MARKUP, theme: "t" });
    }
    if (path === "/api/auth/session") {
      return json(200, {
        user: { id: "u1", username: "tester", role: "editor", hasPassword: true },
        session: { origin: "local", expiresAt: 4_102_444_800_000 },
        ward: { enabled: false, linked: false },
      });
    }
    if (path === "/api/settings") return json(200, { defaultTheme: "t" });
    if (path !== "/api/posts/1") return json(200, []);
    server.reads += 1;
    if (server.answer === "no connection") throw new TypeError("Failed to fetch");
    if (server.answer === "a 500") return json(500, { error: "The database is busy." });
    if (server.answer === "a 404") return json(404, { error: "Post not found" });
    if (server.answer === "a 401") return json(401, { error: "unauthorized" });
    return json(200, { id: 1, markup: MARKUP, theme: "t" });
  });
  return server;
}

let root: Root;
let container: HTMLDivElement;
let leftFor: string[];

beforeEach(() => {
  vi.resetModules();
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
});

const wait = (ms: number) => act(async () => vi.advanceTimersByTimeAsync(ms));

async function openPostOne(answer: Answer) {
  const server = fakeServer(answer);
  window.history.replaceState({}, "", "/posts");
  const { Routes } = await import("../../routes");
  const { navigate } = await import("../../router");
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root.render(createElement(Routes)));
  await act(async () => navigate("/?post=1"));
  await wait(LONGER_THAN_AUTOSAVE_MS);
  return server;
}

const address = () => window.location.pathname + window.location.search;
const source = () => container.querySelector<HTMLTextAreaElement>('[aria-label="Wizard markup"]');
const button = (name: string) => [...document.querySelectorAll("button")].find((b) => b.textContent === name);

async function press(name: string): Promise<void> {
  await act(async () => button(name)!.click());
  await wait(LONGER_THAN_AUTOSAVE_MS);
}

function expectNoEditor(): void {
  expect(source()).toBeNull();
  expect(container.querySelector('[aria-label^="Post title"]')).toBeNull();
  expect(button("Save")).toBeUndefined();
  expect(button("Render")).toBeUndefined();
}

describe("a post that didn't open", () => {
  it.each([
    ["a 500", "The database is busy."],
    ["no connection", "The server did not answer."],
  ] as const)("shows the reason after %s, and writes nothing", async (answer, reason) => {
    const server = await openPostOne(answer);
    expect(container.querySelector('[role="alert"]')!.textContent).toContain(reason);
    expect(button("Try again")).toBeDefined();
    expectNoEditor();
    expect(address()).toBe("/?post=1");
    expect(server.writes).toEqual([]);
  });

  it("opens with Try again once the server answers, and saves to that post", async () => {
    const server = await openPostOne("a 500");
    server.answer = "the post";
    await press("Try again");
    expect(source()!.value).toBe(MARKUP);
    expect(button("Try again")).toBeUndefined();
    expect(server.writes).toEqual([]);
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(source(), `${MARKUP}\n`);
      source()!.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await wait(LONGER_THAN_AUTOSAVE_MS);
    expect(server.writes).toEqual(["PUT /api/posts/1"]);
  });

  it("asks once when Try again is pressed twice", async () => {
    const server = await openPostOne("a 500");
    const retry = button("Try again")!;
    await act(async () => retry.click());
    await act(async () => retry.click());
    await wait(LONGER_THAN_AUTOSAVE_MS);
    expect(server.reads).toBe(2);
    expect(button("Try again")).toBeDefined();
  });

  it("sends an ended session to sign in, with the post's address to come back to", async () => {
    const server = await openPostOne("a 401");
    expect(leftFor).toContain("/login?next=%2F%3Fpost%3D1");
    expectNoEditor();
    expect(server.writes).toEqual([]);
  });

  it("says after a 404 that the post is gone, and starts a new one only when asked", async () => {
    const server = await openPostOne("a 404");
    expect(container.textContent).toContain("That post no longer exists.");
    expect(button("Try again")).toBeUndefined();
    expectNoEditor();
    expect(server.writes).toEqual([]);
    await press("New post");
    expect(source()!.value).toContain("Hello, Wizard");
    expect(address()).toBe("/");
    expect(server.writes).toEqual([]);
  });

  it("goes back to the posts from a post that is gone", async () => {
    await openPostOne("a 404");
    await press("Back to your posts");
    expect(address()).toBe("/posts");
    expect(container.textContent).toContain("The posts page");
  });
});
