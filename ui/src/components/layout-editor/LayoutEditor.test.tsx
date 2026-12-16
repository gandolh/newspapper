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
const SECOND_HEADING = [...PATHS[1]!, 0];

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
    selection: PATHS[1]!,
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
    const [removed, selection] = vi.mocked(props.onChange).mock.calls[0]!;
    expect(removed).not.toContain("Second");
    expect(removed).toContain("Body two");
    expect(selection).toBeNull();

    await press(dialog()!.querySelector('[aria-label="Slide canvas"]')!, "Delete");
    expect(vi.mocked(props.onChange).mock.calls[1]![0]).toBe(removed);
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
    const [next, selection] = vi.mocked(props.onChange).mock.calls[0]!;
    expect(next).toContain('<Image src="up-7"');
    const placed = elementAtPath(parse(next).doc, selection);
    expect(placed?.type).toBe("Image");
    expect(selection?.slice(0, PATHS[1]!.length)).toEqual(PATHS[1]);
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

  describe("editing text in place", () => {
    const TITLED =
      "<head><title>My post</title><date>Dec 3</date></head><body>" +
      "<Slide><Heading>{title}</Heading><Text>Published {date}</Text><List><Item>One</Item></List></Slide>" +
      "</body>";

    const block = (text: string) =>
      Array.from(dialog()!.querySelectorAll<HTMLElement>("[data-wzd-offset]")).find((el) => el.textContent === text)!;

    const editable = () => dialog()!.querySelector<HTMLElement>("[data-wzd-editing]");

    async function doubleClick(el: Element) {
      await act(async () => {
        el.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
      });
    }

    async function type(value: string) {
      await act(async () => {
        editable()!.textContent = value;
      });
    }

    it("types into a literal heading and commits on Enter", async () => {
      const { props } = await mount();
      await doubleClick(block("Second"));
      expect(editable()?.textContent).toBe("Second");
      await type("A new heading");
      await press(editable()!, "Enter");
      expect(editable()).toBeNull();
      const [next] = vi.mocked(props.onChange).mock.calls.at(-1)!;
      expect(next).toContain("<Heading>A new heading</Heading>");
      expect(next).toContain("Body two");
    });

    it("puts the old text back on Esc, without closing the view", async () => {
      const { props } = await mount();
      await doubleClick(block("Second"));
      await type("Thrown away");
      const calls = vi.mocked(props.onChange).mock.calls.length;
      await press(editable()!, "Escape");
      expect(editable()).toBeNull();
      expect(vi.mocked(props.onChange).mock.calls.length).toBe(calls);
      expect(block("Second")).toBeDefined();
      expect(props.onClose).not.toHaveBeenCalled();
    });

    it("shows the post title for a heading that reads {title} and commits to the head", async () => {
      const { props } = await mount({ source: TITLED, slideIndex: 0, selection: slidePaths(parse(TITLED).doc)[0] });
      await doubleClick(block("My post"));
      expect(editable()?.textContent).toBe("My post");
      expect(dialog()?.textContent).toContain("Post title");
      await type("Renamed post");
      await press(editable()!, "Enter");
      const [next] = vi.mocked(props.onChange).mock.calls.at(-1)!;
      expect(next).toContain("<title>Renamed post</title>");
      expect(next).toContain("<Heading>{title}</Heading>");
    });

    it("commits nothing when a {title} heading is emptied", async () => {
      const { props } = await mount({ source: TITLED, slideIndex: 0, selection: slidePaths(parse(TITLED).doc)[0] });
      await doubleClick(block("My post"));
      const calls = vi.mocked(props.onChange).mock.calls.length;
      await type("   ");
      await press(editable()!, "Enter");
      expect(vi.mocked(props.onChange).mock.calls.length).toBe(calls);
      expect(editable()).toBeNull();
    });

    it("shows the tokens of mixed text while it is edited", async () => {
      const { props } = await mount({ source: TITLED, slideIndex: 0, selection: slidePaths(parse(TITLED).doc)[0] });
      await doubleClick(block("Published Dec 3"));
      expect(editable()?.textContent).toBe("Published {date}");
      expect(dialog()?.textContent).not.toContain("Post date");
      await type("Out on {date}");
      await press(editable()!, "Enter");
      const [next] = vi.mocked(props.onChange).mock.calls.at(-1)!;
      expect(next).toContain("<Text>Out on {date}</Text>");
      expect(next).toContain("<date>Dec 3</date>");
    });

    it("edits the item text and leaves its bullet alone", async () => {
      await mount({ source: TITLED, slideIndex: 0, selection: slidePaths(parse(TITLED).doc)[0] });
      const item = Array.from(dialog()!.querySelectorAll<HTMLElement>("[data-wzd-offset]"))
        .filter((el) => el.textContent === "•One")
        .at(-1)!;
      await doubleClick(item);
      expect(editable()?.textContent).toBe("One");
      expect(item.textContent).toContain("•");
    });

    it("does not drag the block being edited", async () => {
      await mount();
      expect(block("Second").className).toContain("touch-none");
      await doubleClick(block("Second"));
      expect(block("Second").className).not.toContain("touch-none");
    });

    it("opens already editing the selected block when the host asks", async () => {
      await mount({ selection: SECOND_HEADING, editOnOpen: true });
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 300));
      });
      expect(editable()?.textContent).toBe("Second");
    });
  });
});
