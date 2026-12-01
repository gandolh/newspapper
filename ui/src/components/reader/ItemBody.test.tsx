// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { ItemBody } from "./ItemBody";

vi.mock("./sanitize", () => ({
  sanitizeItemHtml: (html: string | null) => html ?? "",
  textParagraphs: () => [],
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

describe("ItemBody", () => {
  it("keeps the same text nodes when the pane re-renders", () => {
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    const html = "<p>First paragraph of the item.</p><p>Second.</p>";

    act(() => root!.render(<ItemBody item={{ contentHtml: html, contentText: "" }} empty={null} />));
    const text = host.querySelector("p")!.firstChild;
    expect(text?.textContent).toBe("First paragraph of the item.");

    act(() => root!.render(<ItemBody item={{ contentHtml: html, contentText: "" }} empty={<span />} />));
    expect(host.querySelector("p")!.firstChild).toBe(text);
    expect(text!.isConnected).toBe(true);
  });
});
