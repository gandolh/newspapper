import { getComponentSpec, isElement, type WzdDocument, type WzdElement } from "@newspapper/core/wizard";
import { elementAtPath, isAncestorPath, samePath, type WzdPath } from "../editor/paths.js";

export type Wrapper = "Row" | "Stack";

export interface SlotDescriptor {
  parentPath: WzdPath;
  index: number;
  containerOffset: number;
  childOffset: number | null;
  side: "before" | "after" | "inside" | "held";
  depth: number;
  wrap?: Wrapper;
}

export type DropEdge = "top" | "bottom" | "left" | "right";
export type ZoneEdge = DropEdge | "all";
export type ZoneBands = "edges" | "halves";

export interface DropZone {
  slot: SlotDescriptor;
  edge: ZoneEdge;
  bands: ZoneBands | null;
}

export interface DragSubject {
  component: string;
  path: WzdPath | null;
}

const MAX_COLUMNS = 3;
const FLOW_PARENTS: ReadonlySet<string> = new Set(["Slide", "Stack", "Row"]);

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

export function blockPathOf(slot: SlotDescriptor): WzdPath {
  if (slot.side === "inside") return slot.parentPath;
  return [...slot.parentPath, slot.side === "after" ? slot.index - 1 : slot.index];
}

function insertEdge(parentType: string, side: "before" | "after"): DropEdge {
  if (parentType === "Row") return side === "before" ? "left" : "right";
  return side === "before" ? "top" : "bottom";
}

function columnCount(el: WzdElement): number {
  return el.children.filter(isElement).length;
}

function insertZone(doc: WzdDocument, slot: SlotDescriptor, own: WzdPath | null): DropZone | null {
  if (slot.side === "inside") return { slot, edge: "all", bands: null };
  if (slot.side === "held") return null;
  const parent = elementAtPath(doc, slot.parentPath);
  if (!parent) return null;
  const reorder = own !== null && samePath(own.slice(0, -1), slot.parentPath);
  if (parent.type === "Row" && columnCount(parent) >= MAX_COLUMNS && !reorder) return null;
  return {
    slot,
    edge: insertEdge(parent.type, slot.side),
    bands: parent.type === "List" ? "halves" : "edges",
  };
}

function wrapZones(doc: WzdDocument, rootPath: WzdPath, component: string, rendered: ReadonlySet<number>): DropZone[] {
  const out: DropZone[] = [];
  const visit = (path: WzdPath): void => {
    const parent = elementAtPath(doc, path);
    if (!parent) return;
    parent.children.forEach((child, index) => {
      if (!isElement(child)) return;
      const childPath = [...path, index];
      visit(childPath);
      if (!FLOW_PARENTS.has(parent.type) || !rendered.has(parent.loc.start.offset)) return;
      if (!rendered.has(child.loc.start.offset)) return;
      const wrapper: Wrapper = parent.type === "Row" ? "Stack" : "Row";
      if (!canContain(parent.type, wrapper) || !canContain(wrapper, component) || !canContain(wrapper, child.type)) {
        return;
      }
      const base = {
        parentPath: path,
        containerOffset: parent.loc.start.offset,
        childOffset: child.loc.start.offset,
        depth: path.length - rootPath.length,
        wrap: wrapper,
      };
      out.push({
        slot: { ...base, index, side: "before" },
        edge: wrapper === "Row" ? "left" : "top",
        bands: "edges",
      });
      out.push({
        slot: { ...base, index: index + 1, side: "after" },
        edge: wrapper === "Row" ? "right" : "bottom",
        bands: "edges",
      });
    });
  };
  visit(rootPath);
  return out;
}

function heldZone(doc: WzdDocument, rootPath: WzdPath, own: WzdPath, rendered: ReadonlySet<number>): DropZone | null {
  if (!isAncestorPath(rootPath, own)) return null;
  const parentPath = own.slice(0, -1);
  const parent = elementAtPath(doc, parentPath);
  const block = elementAtPath(doc, own);
  const index = own.at(-1);
  if (!parent || !block || index === undefined || !rendered.has(block.loc.start.offset)) return null;
  return {
    slot: {
      parentPath,
      index,
      containerOffset: parent.loc.start.offset,
      childOffset: block.loc.start.offset,
      side: "held",
      depth: parentPath.length - rootPath.length,
    },
    edge: "all",
    bands: null,
  };
}

export function dropZones(
  doc: WzdDocument,
  rootPath: WzdPath,
  drag: DragSubject | null,
  rendered: ReadonlySet<number>,
): DropZone[] {
  if (!drag) return [];
  const own = drag.path;
  const onOwn = (zone: DropZone): boolean => {
    if (!own) return false;
    const block = blockPathOf(zone.slot);
    return samePath(own, block) || isAncestorPath(own, block);
  };

  const inserts = slotsForSubtree(doc, rootPath, drag.component, rendered)
    .map((slot) => insertZone(doc, slot, own))
    .filter((zone): zone is DropZone => zone !== null);
  const wraps = wrapZones(doc, rootPath, drag.component, rendered);
  const out = [...inserts, ...wraps].filter((zone) => !onOwn(zone));
  const held = own ? heldZone(doc, rootPath, own, rendered) : null;
  if (held) out.push(held);
  return out.sort((a, b) => a.slot.depth - b.slot.depth);
}
