// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { EditorIsland } from "./EditorIsland";
import { LINE, postsServer } from "./test-support/postsServer";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const AUTOSAVE_MS = 1_000;
const TEN_MINUTES_MS = 600_000;
const WAITING = "Not saved, waiting for you";

type Answer = "arrives" | "is lost" | "waits";

const wzd = (words: string) => `<head><title>T</title></head><body><Slide><Text>${words}</Text></Slide></body>`;

const json = (body: unknown) =>
  new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });

const wait = (ms: number) => act(async () => vi.advanceTimersByTimeAsync(ms));

function fakeServer(stored: string[]) {
  const { posts, themes, respond } = postsServer(stored);
  const held: (() => void)[] = [];
  const server = {
    posts,
    themes,
    answer: "arrives" as Answer,
    saves: 0,
    async answerHeld() {
      await act(async () => held.splice(0).forEach((answer) => answer()));
      await wait(0);
    },
  };
  vi.stubGlobal("fetch", async (input: string, init: RequestInit = {}) => {
    const path = new URL(input, "http://localhost").pathname;
    const method = init.method ?? "GET";
    if (path === "/api/settings") return json({ defaultTheme: "t" });
    if (path === "/api/themes") return json([]);
    if (method === "GET") return respond(path, method, "");
    server.saves += 1;
    const answer = server.answer;
    const response = respond(path, method, String(init.body));
    if (answer === "waits") await new Promise<void>((resolve) => held.push(resolve));
    if (answer === "is lost") throw new TypeError("Failed to fetch");
    return response;
  });
  return server;
}

const roots: Root[] = [];

beforeEach(() => vi.useFakeTimers());

afterEach(async () => {
  await act(async () => roots.splice(0).forEach((root) => root.unmount()));
  document.body.innerHTML = "";
  vi.useRealTimers();
  vi.unstubAllGlobals();
  window.history.replaceState({}, "", "/");
});

async function openWindow(url = "/?post=1") {
  window.history.replaceState({}, "", url);
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  roots.push(root);
  await act(async () => root.render(createElement(EditorIsland)));
  await wait(0);

  const field = () => container.querySelector<HTMLTextAreaElement>('[aria-label="Wizard markup"]')!;
  const buttons = () => [...container.querySelectorAll("button"), ...document.querySelectorAll("button")];
  const button = (name: string) => buttons().find((b) => b.textContent === name);
  const typeOnly = (words: string) =>
    act(async () => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(field(), wzd(words));
      field().dispatchEvent(new Event("input", { bubbles: true }));
    });
  return {
    typeOnly,
    async type(words: string) {
      await typeOnly(words);
      await wait(AUTOSAVE_MS);
    },
    async press(name: string) {
      await act(async () => button(name)!.click());
      await wait(0);
    },
    async deleteText(words: string) {
      await act(async () => {
        const at = field().value.indexOf(words);
        field().focus();
        field().setSelectionRange(at, at);
        field().dispatchEvent(new KeyboardEvent("keyup", { key: "ArrowLeft", bubbles: true }));
      });
      await this.press("Delete");
    },
    offers: (name: string) => button(name) !== undefined,
    undos: () => [...document.querySelectorAll("button")].filter((b) => b.textContent === "Undo").length,
    text: () => field().value,
    says: (words: string) => container.textContent.includes(words),
    alert: () => container.querySelector('[role="alert"]')?.textContent,
  };
}

async function askTheSecondWindow() {
  const server = fakeServer([wzd("opened")]);
  const first = await openWindow();
  const second = await openWindow();
  await first.type("first");
  await second.type("second");
  return { server, first, second };
}

describe("a post is changed in one window, and then typed in another", () => {
  let stored: string | undefined;

  it("the second window asks, and its saving stops", async () => {
    const { server, first, second } = await askTheSecondWindow();
    stored = server.posts.get(1);
    expect(second.alert()).toContain(LINE);
    expect(second.says(WAITING)).toBe(true);
    expect(second.text()).toBe(wzd("second"));
    expect(first.says(LINE)).toBe(false);

    const sent = server.saves;
    await second.type("second, and more");
    await wait(TEN_MINUTES_MS);
    expect(server.saves).toBe(sent);
    expect(second.says(WAITING)).toBe(true);
    expect(second.text()).toBe(wzd("second, and more"));
  });

  it("the first window's text is on the server", () => {
    expect(stored).toBe(wzd("first"));
  });
});

describe("Load the newer text", () => {
  it("shows the first window's text and theme, and the second window writes on from there", async () => {
    const { server, first, second } = await askTheSecondWindow();
    await second.press("Load the newer text");
    expect(second.text()).toBe(wzd("first"));
    expect(second.says(LINE)).toBe(false);
    expect(second.says("Saved")).toBe(true);
    expect(document.body.textContent).toContain("The newer text is here");

    await second.type("first, then second");
    expect(second.offers("Undo")).toBe(false);
    expect(server.posts.get(1)).toBe(wzd("first, then second"));
    await first.type("first again");
    expect(first.says(LINE)).toBe(true);
  });

  it("Undo brings the second window's text and the question back, and stores nothing", async () => {
    const { server, second } = await askTheSecondWindow();
    const sent = server.saves;
    await second.press("Load the newer text");
    await second.press("Undo");
    await wait(TEN_MINUTES_MS);
    expect(second.text()).toBe(wzd("second"));
    expect(second.says(LINE)).toBe(true);
    expect(second.says(WAITING)).toBe(true);
    expect(second.offers("Undo")).toBe(false);
    expect(server.saves).toBe(sent);
    expect(server.posts.get(1)).toBe(wzd("first"));

    await second.press("Keep mine");
    expect(server.posts.get(1)).toBe(wzd("second"));
    expect(second.says("Saved")).toBe(true);
  });

  it("takes a theme that another window chose, and Undo takes this window's theme back", async () => {
    const server = fakeServer([wzd("opened")]);
    const second = await openWindow();
    server.themes.set(1, "u");
    await second.type("second");
    expect(second.says(LINE)).toBe(true);
    await second.press("Load the newer text");
    await second.press("Undo");
    await second.press("Keep mine");
    expect(server.themes.get(1)).toBe("t");

    server.themes.set(1, "u");
    await second.type("third");
    await second.press("Load the newer text");
    await second.type("fourth");
    expect(server.posts.get(1)).toBe(wzd("fourth"));
    expect(server.themes.get(1)).toBe("u");
  });
});

describe("a block is deleted while the line asks", () => {
  it("Load the newer text ends the offer to bring the block back", async () => {
    const { server, second } = await askTheSecondWindow();
    await second.deleteText("second");
    const shorter = second.text();
    expect(shorter).not.toContain("second");
    expect(second.undos()).toBe(1);

    await second.press("Load the newer text");
    await wait(500);
    expect(second.undos()).toBe(1);
    await second.press("Undo");
    expect(second.text()).toBe(shorter);
    expect(second.says(LINE)).toBe(true);
    await wait(TEN_MINUTES_MS);
    expect(server.posts.get(1)).toBe(wzd("first"));
  });
});

describe("Keep mine", () => {
  it("stores the second window's text, and the next edit is saved without a question", async () => {
    const { server, first, second } = await askTheSecondWindow();
    await second.press("Keep mine");
    expect(server.posts.get(1)).toBe(wzd("second"));
    expect(second.says(LINE)).toBe(false);
    await second.type("second again");
    expect(server.posts.get(1)).toBe(wzd("second again"));
    expect(second.says(LINE)).toBe(false);

    await first.type("first again");
    expect(first.says(LINE)).toBe(true);
    expect(server.posts.get(1)).toBe(wzd("second again"));
  });

  it("asks again when the post was changed once more meanwhile", async () => {
    const { server, first, second } = await askTheSecondWindow();
    await first.type("third change");
    await second.press("Keep mine");
    expect(server.posts.get(1)).toBe(wzd("third change"));
    expect(second.says(LINE)).toBe(true);
    expect(second.text()).toBe(wzd("second"));

    await second.press("Load the newer text");
    expect(second.text()).toBe(wzd("third change"));
  });

  it("is tried again after a lost answer, and nobody is asked", async () => {
    const { server, second } = await askTheSecondWindow();
    server.answer = "is lost";
    await second.press("Keep mine");
    expect(second.says("Save failed")).toBe(true);
    server.answer = "arrives";
    await wait(TEN_MINUTES_MS);
    expect(second.says("Saved")).toBe(true);
    expect(second.says(LINE)).toBe(false);
    expect(server.posts.get(1)).toBe(wzd("second"));
  });
});

describe("the refusal arrives while someone is typing", () => {
  it("keeps every letter in the field, and Keep mine stores them", async () => {
    const server = fakeServer([wzd("opened")]);
    const first = await openWindow();
    const second = await openWindow();
    await first.type("first");
    server.answer = "waits";
    await second.type("sec");
    await second.typeOnly("second, typed on");
    await wait(AUTOSAVE_MS);
    server.answer = "arrives";
    await server.answerHeld();
    expect(second.says(LINE)).toBe(true);
    expect(second.text()).toBe(wzd("second, typed on"));
    expect(server.posts.get(1)).toBe(wzd("first"));

    await second.press("Keep mine");
    expect(server.posts.get(1)).toBe(wzd("second, typed on"));
  });
});

describe("the answer of a save is lost", () => {
  async function loseAnAnswer() {
    const server = fakeServer([wzd("opened")]);
    const page = await openWindow();
    server.answer = "is lost";
    await page.type("one");
    expect(page.says("Save failed")).toBe(true);
    server.answer = "arrives";
    return { server, page };
  }

  it.each([
    ["the same text is sent again", undefined, "one"],
    ["another text is sent next", "two", "two"],
  ])("nobody is asked when %s", async (_name, next, last) => {
    const { server, page } = await loseAnAnswer();
    if (next) await page.type(next);
    else await wait(TEN_MINUTES_MS);
    expect(page.says(LINE)).toBe(false);
    expect(page.says("Saved")).toBe(true);
    expect(server.posts.get(1)).toBe(wzd(last));
  });

  it("the window asks when another one changed the post after that", async () => {
    const { server, page } = await loseAnAnswer();
    const other = await openWindow();
    expect(other.text()).toBe(wzd("one"));
    await other.type("other");
    await page.type("two");
    expect(page.says(LINE)).toBe(true);
    expect(server.posts.get(1)).toBe(wzd("other"));
  });
});

describe("the answer to the first save of a post is lost, and another window changes the post", () => {
  async function loseTheFirstAnswer() {
    const server = fakeServer([]);
    const writer = await openWindow("/");
    server.answer = "is lost";
    await writer.type("new");
    server.answer = "arrives";
    const other = await openWindow();
    await other.type("other");
    await writer.type("new, typed on");
    return { server, writer };
  }

  it("the window that wrote it asks, and Keep mine stores its text in the same post", async () => {
    const { server, writer } = await loseTheFirstAnswer();
    expect(writer.says(LINE)).toBe(true);
    expect([...server.posts.values()]).toEqual([wzd("other")]);
    window.history.replaceState({}, "", "/");
    await writer.press("Keep mine");
    expect([...server.posts.values()]).toEqual([wzd("new, typed on")]);
    expect(window.location.search).toBe("?post=1");
  });

  it("Load the newer text puts the post in the address", async () => {
    const { server, writer } = await loseTheFirstAnswer();
    window.history.replaceState({}, "", "/");
    await writer.press("Load the newer text");
    expect(writer.text()).toBe(wzd("other"));
    expect(window.location.search).toBe("?post=1");
    await writer.type("other, typed on");
    expect([...server.posts.values()]).toEqual([wzd("other, typed on")]);
  });
});
