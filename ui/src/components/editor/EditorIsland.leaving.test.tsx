// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { LINE, postsServer, watchForTheLine } from "./test-support/postsServer";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("../../proofSheet", () => ({ default: null }));
vi.mock("../posts/PostsIsland", () => ({ PostsIsland: () => createElement("p", {}, "The posts page") }));
vi.mock("../reader/ReaderIsland", () => ({ ReaderIsland: () => null }));
vi.mock("../settings/SettingsIsland", () => ({ SettingsIsland: () => null }));

const KEEPALIVE_LIMIT_BYTES = 64 * 1024;

const wzd = (words: string) => `<head><title>T</title></head><body><Slide><Text>${words}</Text></Slide></body>`;

const json = (status: number, body: unknown) =>
  new Response(status === 204 ? null : JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });

type Mood = "answers" | "is down" | "is slow";

function fakeServer(stored: string[]) {
  const { posts, respond } = postsServer(stored);
  const held: (() => void)[] = [];
  const server = {
    posts,
    mood: "answers" as Mood,
    session: true,
    saves: 0,
    answerHeld: () => held.splice(0).forEach((answer) => answer()),
  };

  function save(path: string, method: string, body: string): Response {
    return server.session ? respond(path, method, body) : json(401, { error: "unauthorized" });
  }

  vi.stubGlobal("fetch", async (input: string, init: RequestInit = {}) => {
    const path = new URL(input, "http://localhost").pathname;
    const method = init.method ?? "GET";
    const body = typeof init.body === "string" ? init.body : "";
    if (init.keepalive && new TextEncoder().encode(body).length > KEEPALIVE_LIMIT_BYTES) {
      throw new TypeError("Failed to fetch");
    }
    if (path === "/api/auth/session") {
      return json(200, {
        user: { id: "u1", username: "tester", role: "editor", hasPassword: true },
        session: { origin: "local", expiresAt: 4_102_444_800_000 },
        ward: { enabled: false, linked: false },
      });
    }
    if (server.mood === "is down" && method !== "GET") throw new TypeError("Failed to fetch");
    if (path === "/api/auth/logout") {
      server.session = false;
      return json(204, null);
    }
    if (path === "/api/settings") return json(200, { defaultTheme: "t" });
    if (path.startsWith("/api/posts") && method === "GET") return respond(path, method, "");
    if (path.startsWith("/api/posts")) {
      server.saves += 1;
      if (server.mood === "is slow") await new Promise<void>((resolve) => held.push(resolve));
      return save(path, method, body);
    }
    return json(200, []);
  });
  return server;
}

let root: Root;
let container: HTMLDivElement;
let leftFor: string[];
let visibility: DocumentVisibilityState;
let line: ReturnType<typeof watchForTheLine>;
let twoWindows: boolean;

beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers();
  leftFor = [];
  visibility = "visible";
  line = watchForTheLine();
  twoWindows = false;
  vi.spyOn(window.location, "assign").mockImplementation((url) => void leftFor.push(String(url)));
  vi.spyOn(document, "visibilityState", "get").mockImplementation(() => visibility);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  line.stop();
  expect(line.seen).toBe(twoWindows);
});

const wait = (ms: number) => act(async () => vi.advanceTimersByTimeAsync(ms));

async function openEditor(url: string): Promise<void> {
  window.history.replaceState({}, "", "/posts");
  const { Routes } = await import("../../routes");
  const { navigate } = await import("../../router");
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root.render(createElement(Routes)));
  await act(async () => navigate(url));
  await wait(0);
}

const source = () => container.querySelector<HTMLTextAreaElement>('[aria-label="Wizard markup"]')!;
const button = (name: string) => [...document.querySelectorAll("button")].find((b) => b.textContent === name);
const question = () => button("Stay")?.closest('[role="alertdialog"]') ?? null;

async function write(field: HTMLInputElement | HTMLTextAreaElement, text: string): Promise<void> {
  await act(async () => {
    const prototype = field instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(prototype, "value")!.set!.call(field, text);
    field.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

const type = (markup: string) => write(source(), markup);

async function startTitle(text: string): Promise<HTMLInputElement> {
  await act(async () => container.querySelector<HTMLButtonElement>('[aria-label^="Post title"]')!.click());
  const title = container.querySelector<HTMLInputElement>('input[aria-label="Post title"]')!;
  await act(async () => title.focus());
  await write(title, text);
  return title;
}

async function press(name: string): Promise<void> {
  await act(async () => button(name)!.click());
  await wait(50);
}

async function followLink(name: string): Promise<void> {
  const link = [...container.querySelectorAll("a")].find((a) => a.textContent === name)!;
  await act(async () => link.click());
  await wait(0);
}

async function hidePage(): Promise<void> {
  visibility = "hidden";
  await act(async () => void document.dispatchEvent(new Event("visibilitychange")));
  await wait(0);
}

async function closeTab(): Promise<"the browser asks" | "it closes"> {
  const event = new Event("beforeunload", { cancelable: true });
  await act(async () => void window.dispatchEvent(event));
  return event.defaultPrevented ? "the browser asks" : "it closes";
}

const onPosts = () => window.location.pathname === "/posts" && container.textContent.includes("The posts page");

async function editPostOne() {
  const server = fakeServer([wzd("one")]);
  await openEditor("/?post=1");
  return server;
}

async function failToSave() {
  const server = await editPostOne();
  server.mood = "is down";
  await type(wzd("two"));
  await wait(1_000);
  expect(container.textContent).toContain("Save failed");
  return server;
}

describe("a link at once after typing", () => {
  it("saves the text, then opens the page, and asks nothing", async () => {
    const server = await editPostOne();
    await type(wzd("two"));
    await followLink("Posts");
    expect(server.posts.get(1)).toBe(wzd("two"));
    expect(onPosts()).toBe(true);
    expect(question()).toBeNull();
  });

  it("keeps a post that was never saved, once", async () => {
    const server = fakeServer([]);
    await openEditor("/");
    await type(wzd("new"));
    await followLink("Posts");
    await wait(120_000);
    expect([...server.posts.values()]).toEqual([wzd("new")]);
    expect(onPosts()).toBe(true);
    expect(window.location.search).toBe("");
  });

  it("waits for what is typed while the save is on its way", async () => {
    const server = await editPostOne();
    server.mood = "is slow";
    await type(wzd("two"));
    await followLink("Posts");
    await type(wzd("three"));
    await act(async () => server.answerHeld());
    await wait(0);
    expect(onPosts()).toBe(false);
    await act(async () => server.answerHeld());
    await wait(0);
    expect(server.posts.get(1)).toBe(wzd("three"));
    expect(onPosts()).toBe(true);
  });

  it("goes on at once, with no save, when nothing is unsaved", async () => {
    const server = await editPostOne();
    await followLink("Posts");
    expect(onPosts()).toBe(true);
    expect(server.saves).toBe(0);
  });
});

describe("a link after a failed save", () => {
  it("saves now and goes on when the server is back, with a retry still waiting", async () => {
    const server = await failToSave();
    server.mood = "answers";
    await followLink("Posts");
    expect(server.posts.get(1)).toBe(wzd("two"));
    expect(onPosts()).toBe(true);
    expect(question()).toBeNull();
  });

  it("asks when it fails again, and Stay keeps the text and the retries", async () => {
    const server = await failToSave();
    await followLink("Posts");
    expect(question()!.textContent).toContain("could not be saved");
    expect(window.location.pathname).toBe("/");
    await press("Stay");
    expect(question()).toBeNull();
    expect(source().value).toBe(wzd("two"));

    server.mood = "answers";
    await wait(60_000);
    expect(server.posts.get(1)).toBe(wzd("two"));
    expect(onPosts()).toBe(false);
  });

  it("leaves the text behind on Leave without saving", async () => {
    const server = await failToSave();
    await followLink("Posts");
    await press("Leave without saving");
    expect(onPosts()).toBe(true);
    server.mood = "answers";
    await wait(120_000);
    expect(server.posts.get(1)).toBe(wzd("one"));
  });

  it("goes on by itself when a retry gets through while the question is open", async () => {
    const server = await failToSave();
    await followLink("Posts");
    server.mood = "answers";
    await wait(60_000);
    expect(server.posts.get(1)).toBe(wzd("two"));
    expect(question()).toBeNull();
    expect(onPosts()).toBe(true);
  });
});

describe("a link while the server doesn't answer", () => {
  async function leaveSlowly() {
    const server = await editPostOne();
    server.mood = "is slow";
    await type(wzd("two"));
    await followLink("Posts");
    await wait(4_900);
    expect(question()).toBeNull();
    await wait(200);
    expect(question()!.textContent).toContain("not gone through yet");
    return server;
  }

  it("asks after five seconds, and goes on when the answer comes", async () => {
    const server = await leaveSlowly();
    await act(async () => server.answerHeld());
    await wait(0);
    expect(server.posts.get(1)).toBe(wzd("two"));
    expect(question()).toBeNull();
    expect(onPosts()).toBe(true);
  });

  it("stays after Stay, also when the answer comes later", async () => {
    const server = await leaveSlowly();
    await press("Stay");
    await act(async () => server.answerHeld());
    await wait(0);
    expect(source().value).toBe(wzd("two"));
    expect(container.textContent).toContain("Saved");
  });

  it("leaves the next page alone when a new post is stored after Leave without saving", async () => {
    const server = fakeServer([]);
    await openEditor("/");
    server.mood = "is slow";
    await type(wzd("new"));
    await followLink("Posts");
    await wait(5_000);
    await press("Leave without saving");
    await act(async () => server.answerHeld());
    await wait(0);
    expect(onPosts()).toBe(true);
    expect(window.location.search).toBe("");
  });
});

describe("Sign out", () => {
  it("saves first, and ends the session after that", async () => {
    const server = await editPostOne();
    await type(wzd("two"));
    await press("Sign out");
    expect(server.posts.get(1)).toBe(wzd("two"));
    expect(server.session).toBe(false);
    expect(leftFor).toEqual(["/login"]);
    expect(await closeTab()).toBe("it closes");
  });

  it("waits for a save that is on its way, and sends its text once", async () => {
    const server = await editPostOne();
    server.mood = "is slow";
    await type(wzd("two"));
    await wait(1_000);
    await press("Sign out");
    expect(server.session).toBe(true);
    await act(async () => server.answerHeld());
    await wait(0);
    expect(server.posts.get(1)).toBe(wzd("two"));
    expect(server.session).toBe(false);
    expect(server.saves).toBe(1);
  });

  it("keeps the session while the question is open, and after Stay", async () => {
    const server = await editPostOne();
    server.mood = "is slow";
    await type(wzd("two"));
    await press("Sign out");
    await wait(5_000);
    expect(question()).not.toBeNull();
    await press("Stay");
    await wait(60_000);
    expect(server.session).toBe(true);
    expect(leftFor).toEqual([]);
    expect(source().value).toBe(wzd("two"));
  });

  it("asks once: the browser doesn't ask again after Leave without saving", async () => {
    const server = await editPostOne();
    server.mood = "is slow";
    await type(wzd("two"));
    await press("Sign out");
    await wait(5_000);
    await press("Leave without saving");
    expect(server.session).toBe(false);
    expect(leftFor).toEqual(["/login"]);
    expect(await closeTab()).toBe("it closes");
  });

  it("still guards the text when signing out fails after Leave without saving", async () => {
    await failToSave();
    await press("Sign out");
    await press("Leave without saving");
    expect(leftFor).toEqual([]);
    expect(await closeTab()).toBe("the browser asks");
    await followLink("Posts");
    expect(question()).not.toBeNull();
  });
});

describe("closing the tab", () => {
  it("makes the browser ask only while something is unsaved", async () => {
    await editPostOne();
    expect(await closeTab()).toBe("it closes");
    await type(wzd("two"));
    expect(await closeTab()).toBe("the browser asks");
    await wait(1_000);
    expect(container.textContent).toContain("Saved");
    expect(await closeTab()).toBe("it closes");
  });

  it("counts a title that is still being typed", async () => {
    await editPostOne();
    await startTitle("A new title");
    expect(await closeTab()).toBe("the browser asks");
    expect(source().value).toContain("A new title");
  });
});

describe("a hidden page", () => {
  it("saves at once", async () => {
    const server = await editPostOne();
    await type(wzd("two"));
    await hidePage();
    expect(server.posts.get(1)).toBe(wzd("two"));
  });

  it("saves a post too long for a request that outlives the page", async () => {
    const server = await editPostOne();
    const long = wzd("ș".repeat(KEEPALIVE_LIMIT_BYTES / 2));
    await type(long);
    await hidePage();
    expect(server.posts.get(1)).toBe(long);
  });

  it("saves a title at once when its field closes after the page is hidden", async () => {
    const server = await editPostOne();
    const title = await startTitle("A new title");
    await hidePage();
    await act(async () => title.blur());
    await wait(0);
    expect(server.posts.get(1)).toContain("A new title");
  });

  it("sends nothing when nothing is unsaved", async () => {
    const server = await editPostOne();
    await hidePage();
    expect(server.saves).toBe(0);
  });
});

describe("the browser's Back", () => {
  const goBack = async () => {
    await act(async () => window.history.back());
    await wait(50);
  };

  it("saves first, then goes back", async () => {
    const server = await editPostOne();
    await type(wzd("two"));
    await goBack();
    expect(server.posts.get(1)).toBe(wzd("two"));
    expect(onPosts()).toBe(true);
  });

  it("keeps the post's address while the question is open", async () => {
    await failToSave();
    await goBack();
    expect(question()).not.toBeNull();
    expect(window.location.pathname + window.location.search).toBe("/?post=1");
    await press("Stay");
    expect(source().value).toBe(wzd("two"));
    await goBack();
    await press("Leave without saving");
    await wait(50);
    expect(onPosts()).toBe(true);
  });
});

describe("while the line asks about a newer text", () => {
  async function beAsked() {
    twoWindows = true;
    const server = await editPostOne();
    server.posts.set(1, wzd("from the other window"));
    await type(wzd("two"));
    await wait(1_000);
    expect(container.textContent).toContain(LINE);
    return server;
  }

  it("a link asks at once, as after a failed save, and Stay leaves the line and the text", async () => {
    await beAsked();
    await followLink("Posts");
    expect(question()!.textContent).toContain("Your last changes aren't saved");
    await press("Stay");
    await wait(60_000);
    expect(onPosts()).toBe(false);
    expect(question()).toBeNull();
    expect(container.textContent).toContain(LINE);
    expect(source().value).toBe(wzd("two"));
  });

  it("Leave without saving opens the page, and the other window's text stays", async () => {
    const server = await beAsked();
    await followLink("Posts");
    await press("Leave without saving");
    expect(onPosts()).toBe(true);
    expect(server.posts.get(1)).toBe(wzd("from the other window"));
  });

  it("a link asks when the refusal comes while it waits for the save", async () => {
    twoWindows = true;
    const server = await editPostOne();
    server.posts.set(1, wzd("from the other window"));
    await type(wzd("two"));
    await followLink("Posts");
    expect(question()!.textContent).toContain("Your last changes aren't saved");
    expect(server.posts.get(1)).toBe(wzd("from the other window"));
  });

  it("a hidden page sends nothing, and the browser asks before the tab closes or loads again", async () => {
    const server = await beAsked();
    const sent = server.saves;
    await hidePage();
    expect(server.saves).toBe(sent);
    expect(await closeTab()).toBe("the browser asks");
  });

  it("nothing asks once the newer text is loaded", async () => {
    await beAsked();
    await press("Load the newer text");
    expect(await closeTab()).toBe("it closes");
    await followLink("Posts");
    expect(onPosts()).toBe(true);
  });
});

describe("signed out while writing", () => {
  it("asks on a link, and says why, but not on the Sign in link", async () => {
    const server = await editPostOne();
    server.session = false;
    await type(wzd("two"));
    await wait(1_000);
    const signIn = [...container.querySelectorAll("a")].find((a) => a.textContent === "Sign in")!;
    signIn.addEventListener("click", (event) => event.preventDefault());
    await act(async () => signIn.click());
    await wait(0);
    expect(question()).toBeNull();

    await followLink("Posts");
    expect(question()!.textContent).toContain("signed out");
    await press("Stay");
    expect(source().value).toBe(wzd("two"));
  });
});
