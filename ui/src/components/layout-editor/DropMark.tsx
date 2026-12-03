import { cn } from "../../lib/cn";
import type { MeasuredZone, ZoneRect } from "./dragTypes.js";
import type { DropEdge, ZoneEdge } from "./slots.js";

const ZONE_EDGE: Record<ZoneEdge, string> = {
  top: "shadow-[inset_0_3px_0_0_var(--color-graphite)]",
  bottom: "shadow-[inset_0_-3px_0_0_var(--color-graphite)]",
  left: "shadow-[inset_3px_0_0_0_var(--color-graphite)]",
  right: "shadow-[inset_-3px_0_0_0_var(--color-graphite)]",
  all: "shadow-[inset_0_0_0_3px_var(--color-graphite)]",
};

const SPLIT_LINE: Record<DropEdge, DropEdge> = { left: "right", right: "left", top: "bottom", bottom: "top" };

interface ZoneMark {
  rect: ZoneRect;
  line: ZoneEdge;
  tint: boolean;
}

function halfOf(rect: ZoneRect, edge: DropEdge): ZoneRect {
  const { left, top, width, height } = rect;
  if (edge === "left") return { left, top, width: width / 2, height };
  if (edge === "right") return { left: left + width / 2, top, width: width / 2, height };
  if (edge === "top") return { left, top, width, height: height / 2 };
  return { left, top: top + height / 2, width, height: height / 2 };
}

function markOf(zone: MeasuredZone): ZoneMark | null {
  if (zone.slot.side === "held") return null;
  if (zone.edge === "all") return { rect: zone.local, line: "all", tint: true };
  if (zone.slot.wrap) return { rect: halfOf(zone.local, zone.edge), line: SPLIT_LINE[zone.edge], tint: true };
  return { rect: zone.local, line: zone.edge, tint: false };
}

export function DropMark({ zone }: { zone: MeasuredZone | null }) {
  const mark = zone ? markOf(zone) : null;
  if (!zone || !mark) return null;
  return (
    <div
      className={cn("pointer-events-none absolute", mark.tint && "bg-wax/28", ZONE_EDGE[mark.line])}
      data-edge={zone.edge}
      data-drop={zone.slot.wrap ? "wrap" : "insert"}
      style={{ left: mark.rect.left, top: mark.rect.top, width: mark.rect.width, height: mark.rect.height }}
    />
  );
}
