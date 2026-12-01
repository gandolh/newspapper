import type { SlotDescriptor } from "./preview/slots.js";
import type { WzdPath } from "./paths.js";

export type DragPayload = { kind: "new"; component: string } | { kind: "move"; path: WzdPath; component: string };

export interface ZoneRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface MeasuredZone {
  key: string;
  slot: SlotDescriptor;
  client: ZoneRect;
  local: ZoneRect;
  edge: "top" | "bottom" | "left" | "right" | "all";
}

export function zoneKey(slideKey: string, slot: SlotDescriptor, edge: string): string {
  return `${slideKey}|${slot.parentPath.join(".")}|${slot.index}|${edge}`;
}

function contains(rect: ZoneRect, x: number, y: number): boolean {
  return x >= rect.left && x <= rect.left + rect.width && y >= rect.top && y <= rect.top + rect.height;
}

export function zoneAt(zones: readonly MeasuredZone[], x: number, y: number): MeasuredZone | null {
  let best: MeasuredZone | null = null;
  for (const zone of zones) {
    if (!contains(zone.client, x, y)) continue;
    if (!best || zone.slot.depth >= best.slot.depth) best = zone;
  }
  return best;
}
