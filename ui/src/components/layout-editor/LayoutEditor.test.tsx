// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import themeJson from "../../../../assets/design-systems/warm-industrial-1.json";
import { parse } from "@newspapper/core/wizard";
import type { Theme } from "@newspapper/core/templates";
import { LayoutEditor, type LayoutEditorProps } from "./index";
import { elementAtPath, slidePaths } from "../editor/paths.js";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const THEME = themeJson as unknown as Theme;

const SOURCE =
  "<head><title>T</title></head><body>" +
  "<Slide><Heading>First</Heading></Slide>" +
  "<Slide><Heading>Second</Heading><Text>Body two</Text></Slide>" +
  "<Slide><Heading>Third</Heading></Slide>" +
  "</body>";

const PATHS = slidePaths(parse(SOURCE).doc);
const SECOND_HEADING = [...PATHS[1], 0];

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(async () => {
  await act(async () => root?.unmount());
  container?.remove();
  document.body.innerHTML = "";
  root = null;
  container = null;
});

async function settle(): Promise<void> {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 50));
  });
}

async function mount(over: Partial<LayoutEditorProps> = {}) {
  const props: LayoutEditorProps = {
    open: true,
    source: SOURCE,
    slideIndex: 1,
    selection: PATHS[1],
    theme: THEME,
    uploadBaseUrl: "/uploads",
    onChange: vi.fn(),
    onSlideChange: vi.fn(),
    requestImage: vi.fn(() => Promise.resolve(null)),
    onClose: vi.fn(),
    ...over,
  };
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root!.render(<LayoutEditor {...props} />));
  await settle();
  const rerender = async (next: Partial<LayoutEditorProps>) => {
    Object.assign(props, next);
    await act(async () => root!.render(<LayoutEditor {...props} />));
    await settle();
  };
  return { props, rerender };
}

const dialog = () => document.querySelector<HTMLElement>('[role="dialog"]');

const button = (name: string) =>
  Array.from(document.querySelectorAll<HTMLButtonElement>("button")).find(
    (el) => el.getAttribute("aria-label") === name || el.textContent?.trim() === name,
  );

async function click(el: Element) {
  await act(async () => {
    el.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
}

async function press(el: Element, key: string) {
  await act(async () => {
    el.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
  });
}

describe("LayoutEditor", () => {
  it("opens on slide 2 as 2/3, and Next moves to slide 3", async () => {
    const { props, rerender } = await mount();
    expect(dialog()?.textContent).toContain("2/3");
    expect(dialog()?.textContent).toContain("Slide 2 of 3");
    expect(dialog()?.textContent).toContain("Second");

    await click(button("Next slide")!);
    expect(props.onSlideChange).toHaveBeenCalledWith(2);
    expect(props.onChange).toHaveBeenCalledWith(SOURCE, PATHS[2]);

    await rerender({ slideIndex: 2, selection: PATHS[2] });
    expect(dialog()?.textContent).toContain("3/3");
    expect(dialog()?.textContent).toContain("Third");
    expect(button("Next slide")?.disabled).toBe(true);
  });

  it("deletes the selected block from its toolbar and with the Delete key", async () => {
    expect(elementAtPath(parse(SOURCE).doc, SECOND_HEADING)?.type).toBe("Heading");
    const { props } = await mount({ selection: SECOND_HEADING });
    const toolbar = document.querySelector('[role="group"][aria-label="Selected block"]');
    expect(toolbar).not.toBeNull();

    await click(Array.from(toolbar!.querySelectorAll("button")).find((b) => b.textContent?.includes("Delete"))!);
    const [removed, selection] = vi.mocked(props.onChange).mock.calls[0];
    expect(removed).not.toContain("Second");
    expect(removed).toContain("Body two");
    expect(selection).toBeNull();

    await press(dialog()!.querySelector('[aria-label="Slide canvas"]')!, "Delete");
    expect(vi.mocked(props.onChange).mock.calls[1][0]).toBe(removed);
  });

  it("keeps the slide itself: no toolbar and no delete when the slide is selected", async () => {
    const { props } = await mount({ selection: PATHS[1] });
    expect(document.querySelector('[aria-label="Selected block"]')).toBeNull();
    await press(dialog()!.querySelector('[aria-label="Slide canvas"]')!, "Delete");
    expect(props.onChange).not.toHaveBeenCalled();
  });

  it("asks the host for an image and inserts nothing when it is cancelled", async () => {
    const { props } = await mount();
    await press(button("Image")!, "Enter");
    await settle();
    expect(props.requestImage).toHaveBeenCalledTimes(1);
    expect(props.onChange).not.toHaveBeenCalled();
  });

  it("inserts the chosen image into the shown slide", async () => {
    const { props } = await mount({ requestImage: vi.fn(() => Promise.resolve("up-7")) });
    await press(button("Image")!, "Enter");
    await settle();
    const [next, selection] = vi.mocked(props.onChange).mock.calls[0];
    expect(next).toContain('<Image src="up-7"');
    const placed = elementAtPath(parse(next).doc, selection);
    expect(placed?.type).toBe("Image");
    expect(selection?.slice(0, PATHS[1].length)).toEqual(PATHS[1]);
  });

  it("will not close while the image request is open", async () => {
    let answer: (ref: string | null) => void = () => undefined;
    const requestImage = vi.fn(
      () =>
        new Promise<string | null>((resolve) => {
          answer = resolve;
        }),
    );
    const { props } = await mount({ requestImage });
    await press(button("Image")!, "Enter");
    await click(button("Done")!);
    expect(props.onClose).not.toHaveBeenCalled();
    await act(async () => answer(null));
    await click(button("Done")!);
    expect(props.onClose).toHaveBeenCalledTimes(1);
  });
});
