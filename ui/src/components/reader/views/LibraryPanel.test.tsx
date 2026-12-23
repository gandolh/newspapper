// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { ToastProvider } from "../../ui";
import { LibraryPanel } from "./LibraryPanel";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(async () => {
  await act(async () => root?.unmount());
  container?.remove();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function openEmptyLibrary(): Promise<void> {
  vi.useFakeTimers();
  vi.stubGlobal(
    "fetch",
    async () => new Response("[]", { status: 200, headers: { "content-type": "application/json" } }),
  );
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () =>
    root!.render(
      <ToastProvider>
        <LibraryPanel />
      </ToastProvider>,
    ),
  );
  await act(async () => vi.advanceTimersByTimeAsync(500));
}

async function type(text: string): Promise<void> {
  const input = container!.querySelector<HTMLInputElement>('input[aria-label="Search saved articles"]')!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, text);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await act(async () => vi.advanceTimersByTimeAsync(500));
}

describe("an empty library", () => {
  it("says nothing is saved without a search, and nothing matches with one", async () => {
    await openEmptyLibrary();
    expect(container!.textContent).toContain("Nothing saved yet");

    await type("zzz");
    expect(container!.textContent).toContain("Nothing matches");
    expect(container!.textContent).toContain("Try another word or another source.");
    expect(container!.textContent).not.toContain("Nothing saved yet");
  });
});
