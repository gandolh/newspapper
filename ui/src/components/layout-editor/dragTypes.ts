import type { DropEdge, SlotDescriptor, ZoneBands, ZoneEdge } from "./slots.js";
import type { WzdPath } from "../editor/paths.js";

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
  edge: ZoneEdge;
  bands?: ZoneBands;
}

const SIDE_BAND_SHARE = 0.25;
const SIDE_BAND_MIN = 12;

export function zoneKey(slideKey: string, slot: SlotDescriptor, edge: string): string {
  return `${slideKey}|${slot.parentPath.join(".")}|${slot.index}|${edge}`;
}

export function edgeAt(rect: ZoneRect, x: number, y: number, bands: ZoneBands = "edges"): DropEdge {
  if (bands === "edges") {
    const band = Math.min(Math.max(rect.width * SIDE_BAND_SHARE, SIDE_BAND_MIN), rect.width / 2);
    if (x < rect.left + band) return "left";
    if (x > rect.left + rect.width - band) return "right";
  }
  return y < rect.top + rect.height / 2 ? "top" : "bottom";
}

function contains(rect: ZoneRect, x: number, y: number): boolean {
  return x >= rect.left && x <= rect.left + rect.width && y >= rect.top && y <= rect.top + rect.height;
}

function holds(zone: MeasuredZone, x: number, y: number): boolean {
  return !zone.bands || edgeAt(zone.client, x, y, zone.bands) === zone.edge;
}

export function zoneAt(zones: readonly MeasuredZone[], x: number, y: number): MeasuredZone | null {
  let depth = -Infinity;
  let best: MeasuredZone | null = null;
  for (const zone of zones) {
    if (!contains(zone.client, x, y) || zone.slot.depth < depth) continue;
    if (zone.slot.depth > depth) {
      depth = zone.slot.depth;
      best = null;
    }
    if (holds(zone, x, y)) best = zone;
  }
  return best;
}

export interface DragSession {
  payload: DragPayload;
  zones: MeasuredZone[];
  hit: MeasuredZone | null;
  x: number;
  y: number;
  measure: () => MeasuredZone[];
}
