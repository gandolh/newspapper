import { WZD_RENDERABLE_NAMES, type WzdDocument } from "@newspapper/core/wizard";
import { elementAtPath, isAncestorPath, samePath, type WzdPath } from "../editor/paths.js";
import { canContain } from "./slots.js";

export const PALETTE_NAMES = WZD_RENDERABLE_NAMES.filter((name) => name !== "Slide");

export interface InsertionPoint {
  parentPath: WzdPath;
  index: number;
}

export function insertionPoint(
  doc: WzdDocument,
  slidePath: WzdPath,
  selection: WzdPath | null,
  component: string,
): InsertionPoint | null {
  if (selection && (samePath(selection, slidePath) || isAncestorPath(slidePath, selection))) {
    const selected = elementAtPath(doc, selection);
    if (selected && canContain(selected.type, component)) {
      return { parentPath: selection, index: selected.children.length };
    }
    const selectedIndex = selection.at(-1);
    if (selection.length > slidePath.length && selectedIndex !== undefined) {
      const parentAt = selection.slice(0, -1);
      const parent = elementAtPath(doc, parentAt);
      if (parent && canContain(parent.type, component)) {
        return { parentPath: parentAt, index: selectedIndex + 1 };
      }
    }
  }
  const slide = elementAtPath(doc, slidePath);
  if (slide && canContain(slide.type, component)) return { parentPath: slidePath, index: slide.children.length };
  return null;
}
