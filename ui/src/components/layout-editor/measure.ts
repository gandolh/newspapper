import type { TNode } from "@newspapper/core/templates";
import { sourceOffsetOf } from "../editor/preview/compileTraced.js";
import type { SlideNodes } from "../editor/preview/SlideCanvas.js";
import { zoneKey, type MeasuredZone } from "./dragTypes.js";
import type { DropZone } from "./slots.js";

export function stampedOffsets(slide: TNode | null): Set<number> {
  const out = new Set<number>();
  const visit = (node: TNode): void => {
    const at = sourceOffsetOf(node);
    if (at !== null) out.add(at);
    if (node.kind === "box") (node.children ?? []).forEach(visit);
    if (node.kind === "repeat") node.children.forEach(visit);
  };
  if (slide) visit(slide);
  return out;
}

export function measureZones(zones: readonly DropZone[], nodes: SlideNodes, frame: HTMLElement): MeasuredZone[] {
  const origin = frame.getBoundingClientRect();
  const measured: MeasuredZone[] = [];
  for (const { slot, edge, bands } of zones) {
    const block = nodes.get(slot.childOffset ?? slot.containerOffset);
    if (!block) continue;
    const rect = block.getBoundingClientRect();
    measured.push({
      key: zoneKey("slide", slot, edge),
      slot,
      edge,
      bands: bands ?? undefined,
      client: { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
      local: { left: rect.left - origin.left, top: rect.top - origin.top, width: rect.width, height: rect.height },
    });
  }
  return measured;
}
