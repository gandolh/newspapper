// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import themeJson from "../../../../assets/design-systems/warm-industrial-1.json";
import { EditorIsland } from "./EditorIsland";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const SOURCE = [
  "<head><title>T</title></head>",
  "<body>",
  "  <Slide><Heading>One</Heading></Slide>",
  "  <Slide>  <Heading>Two</Heading>  <Text>Body two</Text>  </Slide>",
  "  <Slide><Heading>Three</Heading></Slide>",
  "</body>",
  "",
].join("\n");

let root: Root;
let container: HTMLDivElement;

const json = (body: unknown) =>
  new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });

const wait = (ms: number) => act(async () => vi.advanceTimersByTimeAsync(ms));

beforeEach(async () => {
  vi.useFakeTimers();
  vi.stubGlobal("fetch", async (input: unknown) => {
    const url = String(input);
    if (url.endsWith("/api/themes")) return json([{ name: "warm-industrial-1", tokens: themeJson }]);
    if (url.includes("/api/posts")) return json({ id: 1, markup: SOURCE, theme: "warm-industrial-1" });
    return json({ defaultTheme: "warm-industrial-1" });
  });
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root.render(<EditorIsland initialMarkup={SOURCE} />));
  await wait(500);
});

afterEach(async () => {
  await act(async () => root.unmount());
  document.body.innerHTML = "";
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const field = () => document.querySelector<HTMLTextAreaElement>('[aria-label="Wizard markup"]')!;
const buttons = () => [...document.querySelectorAll<HTMLElement>('button, [role="menuitem"]')];
const named = (name: string) => buttons().find((b) => (b.getAttribute("aria-label") ?? b.textContent.trim()) === name);
const undo = () => named("Undo");
const shows = (text: string) => document.body.textContent.includes(text);

async function press(name: string): Promise<void> {
  await act(async () => named(name)!.click());
  await wait(500);
}

async function type(text: string): Promise<void> {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(field(), text);
    field().dispatchEvent(new Event("input", { bubbles: true }));
  });
  await wait(500);
}

async function deleteSlide(number: number): Promise<void> {
  await press(`Slide ${number} actions`);
  await press("Delete slide");
}

async function selectText(words: string): Promise<void> {
  await act(async () => {
    const at = field().value.indexOf(words);
    field().focus();
    field().setSelectionRange(at, at);
    field().dispatchEvent(new KeyboardEvent("keyup", { key: "ArrowLeft", bubbles: true }));
  });
  await wait(500);
}

const offered = (title: string) =>
  [...document.querySelectorAll('[role="dialog"], [role="alertdialog"]')].filter((d) => d.textContent.includes(title));

describe("Undo after a delete", () => {
  it("brings a deleted slide back, letter for letter", async () => {
    await deleteSlide(2);
    expect(field().value).not.toContain("Body two");
    expect(shows("Slide deleted")).toBe(true);

    expect(shows("Nothing selected")).toBe(true);

    await press("Undo");
    expect(field().value).toBe(SOURCE);
    expect(shows("Slide deleted")).toBe(false);
    expect(shows("Nothing selected")).toBe(false);
  });

  it("brings back a block deleted in the inspector, and calls it a block", async () => {
    await selectText("Body two");
    await press("Delete");
    expect(field().value).not.toContain("Body two");
    expect(shows("Block deleted")).toBe(true);
    expect(shows("Slide deleted")).toBe(false);

    await press("Undo");
    expect(field().value).toBe(SOURCE);
  });

  it("brings back a block deleted with the Delete key in the layout view", async () => {
    await selectText("Body two");
    await press("Slide 2 actions");
    await press("Edit layout");
    await selectText("Body two");
    await act(async () => {
      document
        .querySelector('[aria-label="Slide canvas"]')!
        .dispatchEvent(new KeyboardEvent("keydown", { key: "Delete", bubbles: true }));
    });
    await wait(500);
    expect(field().value).not.toContain("Body two");
    expect(shows("Block deleted")).toBe(true);

    await press("Undo");
    expect(field().value).toBe(SOURCE);
  });

  it("offers only the second of two deletes", async () => {
    await deleteSlide(3);
    const afterFirst = field().value;
    await selectText("Body two");
    await press("Delete");
    expect(offered("deleted")).toHaveLength(1);
    expect(shows("Slide deleted")).toBe(false);

    await press("Undo");
    expect(field().value).toBe(afterFirst);
    expect(undo()).toBeUndefined();
  });

  it("ends with the next change of the text", async () => {
    await deleteSlide(3);
    await type(`${field().value}\n`);
    expect(undo()).toBeUndefined();
    expect(shows("Slide deleted")).toBe(false);
  });

  it("offers to bring back the last slide", async () => {
    await deleteSlide(3);
    await deleteSlide(2);
    await deleteSlide(1);
    expect(field().value).not.toContain("<Slide>");

    await press("Undo");
    expect(field().value).toContain("<Heading>One</Heading>");
    expect(field().value).not.toContain("Two");
  });

  it("stays twice as long as another toast, and then leaves nothing to press", async () => {
    await deleteSlide(3);
    const deleted = field().value;
    await wait(6000);
    expect(undo()).toBeDefined();
    await wait(2000);
    expect(undo()).toBeUndefined();
    expect(field().value).toBe(deleted);
  });
});
