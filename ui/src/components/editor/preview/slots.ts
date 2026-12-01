import { getComponentSpec, isElement, type WzdDocument, type WzdElement } from "@newspapper/core/wizard";
import { elementAtPath, type WzdPath } from "../paths.js";

export interface SlotDescriptor {
  parentPath: WzdPath;
  index: number;
  containerOffset: number;
  childOffset: number | null;
  side: "before" | "after" | "inside";
  depth: number;
}

export function canContain(containerType: string, childType: string): boolean {
  const container = getComponentSpec(containerType);
  const child = getComponentSpec(childType);
  if (!container || !child) return false;
  if (container.children !== "elements") return false;
  if (container.allowedChildren && !container.allowedChildren.includes(childType)) return false;
  if (child.requiredParent && !child.requiredParent.includes(containerType)) return false;
  return true;
}

function isContainer(el: WzdElement): boolean {
  const spec = getComponentSpec(el.type);
  return spec?.role === "component" && spec.children === "elements";
}

export function slotsForSubtree(
  doc: WzdDocument,
  rootPath: WzdPath,
  dragType: string | null,
  rendered: ReadonlySet<number>,
): SlotDescriptor[] {
  if (!dragType) return [];
  const out: SlotDescriptor[] = [];

  const visit = (path: WzdPath, depth: number): void => {
    const el = elementAtPath(doc, path);
    if (!el) return;
    if (isContainer(el) && rendered.has(el.loc.start.offset)) {
      const accepts = canContain(el.type, dragType);
      const kids = el.children
        .map((child, index) => ({ child, index }))
        .filter((entry) => isElement(entry.child) && rendered.has(entry.child.loc.start.offset));
      if (accepts) {
        if (!kids.length) {
          out.push({
            parentPath: path,
            index: el.children.length,
            containerOffset: el.loc.start.offset,
            childOffset: null,
            side: "inside",
            depth,
          });
        } else {
          for (const entry of kids) {
            const childOffset = (entry.child as WzdElement).loc.start.offset;
            out.push({
              parentPath: path,
              index: entry.index,
              containerOffset: el.loc.start.offset,
              childOffset,
              side: "before",
              depth,
            });
            out.push({
              parentPath: path,
              index: entry.index + 1,
              containerOffset: el.loc.start.offset,
              childOffset,
              side: "after",
              depth,
            });
          }
        }
      }
    }
    el.children.forEach((child, index) => {
      if (isElement(child)) visit([...path, index], depth + 1);
    });
  };

  visit(rootPath, 0);
  return out.sort((a, b) => a.depth - b.depth);
}
