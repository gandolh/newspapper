// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { EditableTitle } from "./Band";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

async function mount(onCommit: (next: string) => void) {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () =>
    root!.render(<EditableTitle label="Post title" value="Old" fallback="Untitled post" onCommit={onCommit} />),
  );
}

async function open(): Promise<HTMLInputElement> {
  await act(async () => container!.querySelector("button")!.click());
  return container!.querySelector("input")!;
}

async function type(input: HTMLInputElement, value: string) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

async function press(input: HTMLInputElement, key: string) {
  await act(async () => {
    input.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
  });
}

afterEach(async () => {
  await act(async () => root?.unmount());
  container?.remove();
  root = null;
  container = null;
});

describe("EditableTitle", () => {
  it("commits the new title on Enter", async () => {
    const onCommit = vi.fn();
    await mount(onCommit);
    const input = await open();
    await type(input, "New");
    await press(input, "Enter");
    expect(onCommit).toHaveBeenCalledExactlyOnceWith("New");
    expect(container!.querySelector("input")).toBeNull();
  });

  it("puts the old title back on Escape", async () => {
    const onCommit = vi.fn();
    await mount(onCommit);
    const input = await open();
    await type(input, "New");
    await press(input, "Escape");
    expect(onCommit).not.toHaveBeenCalled();
    expect(container!.querySelector("button")!.textContent).toBe("Old");
  });

  it("does not commit an empty title", async () => {
    const onCommit = vi.fn();
    await mount(onCommit);
    const input = await open();
    await type(input, "   ");
    await press(input, "Enter");
    expect(onCommit).not.toHaveBeenCalled();
    expect(container!.querySelector("button")!.textContent).toBe("Old");
  });
});
