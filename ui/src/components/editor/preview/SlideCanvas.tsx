import { useCallback, useEffect, useRef, useState } from "react";
import type { TNode, Theme } from "@newspapper/core/templates";
import { TNodeView, type NodeGestures } from "./TNodeView.js";
import type { DropEdge, DropZone, ZoneEdge } from "./slots.js";
import { zoneKey, type MeasuredZone, type ZoneRect } from "../dragTypes.js";
import { cn } from "../../../lib/cn";

export const SLIDE_SIZE = 1080;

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

export interface SlideCanvasProps {
  slideKey: string;
  slide: TNode;
  theme: Theme;
  scale: number;
  selectedOffset: number | null;
  gestures: NodeGestures;
  slots: readonly DropZone[];
  dragActive: boolean;
  activeZoneKey: string | null;
  onZonesMeasured: (slideKey: string, zones: MeasuredZone[]) => void;
}

export function SlideCanvas({
  slideKey,
  slide,
  theme,
  scale,
  selectedOffset,
  gestures,
  slots,
  dragActive,
  activeZoneKey,
  onZonesMeasured,
}: SlideCanvasProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const nodes = useRef(new Map<number, HTMLElement>());
  const [zones, setZones] = useState<MeasuredZone[]>([]);

  const registerNode = useCallback((offset: number, el: HTMLElement | null) => {
    if (el) nodes.current.set(offset, el);
    else nodes.current.delete(offset);
  }, []);

  useEffect(() => {
    if (!dragActive || !wrapperRef.current) {
      setZones([]);
      onZonesMeasured(slideKey, []);
      return;
    }
    const origin = wrapperRef.current.getBoundingClientRect();
    const measured: MeasuredZone[] = [];

    for (const { slot, edge, bands } of slots) {
      const block = nodes.current.get(slot.childOffset ?? slot.containerOffset);
      if (!block) continue;
      const rect = block.getBoundingClientRect();
      measured.push({
        key: zoneKey(slideKey, slot, edge),
        slot,
        edge,
        bands: bands ?? undefined,
        client: { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
        local: { left: rect.left - origin.left, top: rect.top - origin.top, width: rect.width, height: rect.height },
      });
    }

    setZones(measured);
    onZonesMeasured(slideKey, measured);
  }, [dragActive, slots, slideKey, onZonesMeasured]);

  const inner = SLIDE_SIZE * scale;
  const active = dragActive && activeZoneKey ? zones.find((zone) => zone.key === activeZoneKey) : undefined;
  const mark = active ? markOf(active) : null;

  return (
    <div
      ref={wrapperRef}
      className="relative shrink-0 overflow-hidden bg-slide-paper shadow-[0_0_0_1px_var(--color-hairline)]"
      style={{ width: inner, height: inner }}
      data-drag={dragActive ? "" : undefined}
    >
      <div
        className="flex origin-top-left overflow-hidden font-slide leading-[normal] font-normal [letter-spacing:normal] text-slide-ink normal-nums"
        style={{ width: SLIDE_SIZE, height: SLIDE_SIZE, transform: `scale(${scale})` }}
      >
        <TNodeView
          node={slide}
          theme={theme}
          selectedOffset={selectedOffset}
          gestures={gestures}
          registerNode={registerNode}
        />
      </div>

      {mark && active && (
        <div
          className={cn("pointer-events-none absolute", mark.tint && "bg-wax/28", ZONE_EDGE[mark.line])}
          data-edge={active.edge}
          data-drop={active.slot.wrap ? "wrap" : "insert"}
          style={{
            left: mark.rect.left,
            top: mark.rect.top,
            width: mark.rect.width,
            height: mark.rect.height,
          }}
        />
      )}
    </div>
  );
}
