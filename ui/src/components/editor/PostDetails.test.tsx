// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { PostDetails } from "./PostDetails";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(async () => {
  await act(async () => root?.unmount());
  container?.remove();
  root = null;
  container = null;
});

describe("PostDetails", () => {
  it("commits the caption through onSetHead", async () => {
    const onSetHead = vi.fn();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () =>
      root!.render(<PostDetails head={{ title: "T", caption: "old" }} disabled={false} onSetHead={onSetHead} />),
    );
    await act(async () => container!.querySelector("button")!.click());
    const caption = document.querySelector<HTMLTextAreaElement>("textarea#caption")!;
    expect(caption).not.toBeNull();
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(caption, "new");
      caption.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await act(async () => {
      caption.focus();
      caption.blur();
    });
    expect(onSetHead).toHaveBeenCalledWith("caption", "new");
    expect(document.querySelector("#title")).toBeNull();
  });
});
