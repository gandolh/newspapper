// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import themeJson from "../../../../assets/design-systems/warm-industrial-1.json";
import { parse } from "@newspapper/core/wizard";
import type { Theme } from "@newspapper/core/templates";
import { PreviewPane, type PreviewPaneProps } from "./PreviewPane";
import { compileTraced } from "./preview/compileTraced.js";
import { slidePaths } from "./paths.js";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const THEME = themeJson as unknown as Theme;

const slideSource = (count: number): string =>
  `<head><title>T</title></head><body>${Array.from({ length: count }, (_, i) => `<Slide><Heading>S${i + 1}</Heading></Slide>`).join("")}</body>`;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(async () => {
  await act(async () => root?.unmount());
  container?.remove();
  root = null;
  container = null;
});

async function mount(count: number, over: Partial<PreviewPaneProps> = {}) {
  const doc = parse(slideSource(count)).doc;
  const traced = compileTraced(doc, THEME);
  const props: PreviewPaneProps = {
    doc,
    slides: traced.slides,
    theme: THEME,
    themeError: null,
    stale: false,
    selectedPath: null,
    onSelectPath: vi.fn(),
    gestures: { onSelect: vi.fn(), onOpen: vi.fn() },
    onEditSlide: vi.fn(),
    onAddSlide: vi.fn(),
    onRemoveSlide: vi.fn(),
    onNudgeSlide: vi.fn(),
    ...over,
  };
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root!.render(<PreviewPane {...props} />));
  return { props, paths: slidePaths(doc) };
}

const button = (name: string) =>
  Array.from(document.querySelectorAll<HTMLElement>("button, [role='menuitem']")).find(
    (el) => el.getAttribute("aria-label") === name || el.textContent === name,
  );

async function open(name: string) {
  await act(async () => {
    button(name)!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 50));
  });
}

describe("PreviewPane", () => {
  it("labels every slide n/total and ends the row with one Add slide tile", async () => {
    await mount(3);
    for (const n of [1, 2, 3]) {
      expect(button(`Slide ${n} of 3`)?.textContent).toBe(`${n}/3`);
    }
    expect(document.querySelectorAll("button[aria-label='Add slide']")).toHaveLength(1);
    expect(document.body.textContent).not.toContain("All slides");
  });

  it("disables Move left on the first slide", async () => {
    await mount(3);
    await open("Slide 1 actions");
    expect(button("Move left")?.hasAttribute("data-disabled")).toBe(true);
    expect(button("Move right")?.hasAttribute("data-disabled")).toBe(false);
  });

  it("removes the slide whose menu was used", async () => {
    const { props, paths } = await mount(3);
    await open("Slide 2 actions");
    await act(async () => {
      button("Delete slide")!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(props.onRemoveSlide).toHaveBeenCalledWith(paths[1]);
  });

  it("opens the layout editor from a slide's menu", async () => {
    const { props } = await mount(3);
    await open("Slide 2 actions");
    await act(async () => {
      button("Edit layout")!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(props.onEditSlide).toHaveBeenCalledWith(1);
  });

  it("selects a block on a click and opens it on a double-click, and nothing drags", async () => {
    const { props } = await mount(2);
    const heading = document.querySelectorAll<HTMLElement>("[data-wzd-offset]")[1]!;
    const offset = Number(heading.dataset["wzdOffset"]);
    await act(async () => {
      heading.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      heading.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
    });
    expect(props.gestures.onSelect).toHaveBeenCalledWith(offset);
    expect(props.gestures.onOpen).toHaveBeenCalledWith(offset);
    expect(document.querySelector(".touch-none")).toBeNull();
  });

  it("shows only the tile when the post has no slides", async () => {
    const { props } = await mount(0);
    expect(document.querySelectorAll("button[aria-label^='Slide ']")).toHaveLength(0);
    await act(async () => {
      button("Add slide")!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(props.onAddSlide).toHaveBeenCalledWith(0);
  });
});
