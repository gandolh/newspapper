import {
  format,
  formatDocument,
  isElement,
  parse,
  type WzdDocument,
  type WzdElement,
  type WzdNode,
} from "@newspapper/core/wizard";
import { makeElement, starterElement, writeProp } from "../editor/edits.js";
import { childrenAt, elementAtPath, isAncestorPath, nodeAtPath, samePath, type WzdPath } from "../editor/paths.js";
import { canContain, type SlotDescriptor } from "./slots.js";

export type DropPlace = Pick<SlotDescriptor, "parentPath" | "index" | "side" | "wrap">;

export type Dropped = { kind: "new"; component: string } | { kind: "move"; path: WzdPath };

export interface DropResult {
  source: string;
  select: WzdPath | null;
}

const TIDIED: ReadonlySet<string> = new Set(["Row", "Stack"]);

function pathOf(nodes: readonly WzdNode[], target: WzdNode): number[] | null {
  for (let i = 0; i < nodes.length; i += 1) {
    const node = nodes[i];
    if (node === target) return [i];
    if (!isElement(node)) continue;
    const deeper = pathOf(node.children, target);
    if (deeper) return [i, ...deeper];
  }
  return null;
}

function tidyLeftContainer(doc: WzdDocument, container: WzdElement): void {
  if (!TIDIED.has(container.type) || container.attributes.length > 0 || container.children.length > 1) return;
  const path = pathOf(doc.children, container);
  if (!path) return;
  const siblings = childrenAt(doc, path.slice(0, -1));
  const parent = elementAtPath(doc, path.slice(0, -1));
  if (!siblings || !parent) return;
  const at = path[path.length - 1];
  const only = container.children[0];
  if (!only) {
    siblings.splice(at, 1);
    return;
  }
  if (!isElement(only) || !canContain(parent.type, only.type)) return;
  only.blankLineBefore = container.blankLineBefore;
  siblings.splice(at, 1, only);
}

export function applyDrop(
  source: string,
  place: DropPlace,
  dropped: Dropped,
  props: Record<string, string> = {},
): DropResult {
  const from = dropped.kind === "move" ? dropped.path : null;
  const unchanged: DropResult = { source, select: from };
  if (place.side === "held") return unchanged;
  if (from && (!from.length || samePath(from, place.parentPath) || isAncestorPath(from, place.parentPath))) {
    return unchanged;
  }
  const parsed = parse(source);
  if (parsed.errors.length) return unchanged;
  const doc = parsed.doc;
  const parent = elementAtPath(doc, place.parentPath);
  if (!parent) return unchanged;

  const wrapped = place.wrap ? parent.children[place.side === "after" ? place.index - 1 : place.index] : undefined;
  if (place.wrap && !wrapped) return unchanged;
  const anchor = place.wrap ? undefined : parent.children[place.index];

  let node: WzdNode;
  let left: WzdElement | null = null;
  if (dropped.kind === "move") {
    const moving = nodeAtPath(doc, dropped.path);
    const fromSiblings = childrenAt(doc, dropped.path.slice(0, -1));
    if (!moving || !fromSiblings || moving === wrapped) return unchanged;
    if (!place.wrap && (anchor === moving || parent.children[place.index - 1] === moving)) return unchanged;
    left = elementAtPath(doc, dropped.path.slice(0, -1));
    fromSiblings.splice(fromSiblings.indexOf(moving), 1);
    node = moving;
  } else {
    const fresh = starterElement(dropped.component);
    for (const [k, v] of Object.entries(props)) writeProp(fresh, k, v);
    node = fresh;
  }

  if (place.wrap && wrapped) {
    const children = place.side === "before" ? [node, wrapped] : [wrapped, node];
    const wrapper = makeElement(place.wrap, {}, children);
    wrapper.blankLineBefore = wrapped.blankLineBefore;
    wrapped.blankLineBefore = false;
    node.blankLineBefore = false;
    parent.children.splice(parent.children.indexOf(wrapped), 1, wrapper);
  } else {
    const at = anchor ? parent.children.indexOf(anchor) : parent.children.length;
    parent.children.splice(at, 0, node);
  }
  if (left) tidyLeftContainer(doc, left);

  return { source: format(formatDocument(doc)), select: pathOf(doc.children, node) };
}
