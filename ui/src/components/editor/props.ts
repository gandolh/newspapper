import { allowedValues, type WzdDocument, type WzdElement } from "@newspapper/core/wizard";
import { ancestorPaths, elementAtPath, type WzdPath } from "./paths.js";

export function inheritedAlign(doc: WzdDocument, path: WzdPath): string {
  let align = "left";
  for (const candidate of ancestorPaths(path)) {
    const el = elementAtPath(doc, candidate);
    if (!el) continue;
    const values = allowedValues(el.type, "align");
    const written = el.props["align"];
    if (values && written !== undefined && values.includes(written)) align = written;
  }
  return align;
}

export function textOf(el: WzdElement): string {
  return el.children
    .filter((child) => child.kind === "text")
    .map((child) => (child as { value: string }).value)
    .join(" ");
}
