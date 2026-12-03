import { useLayoutEffect, useRef, type RefObject } from "react";
import { Mark } from "../ui";
import type { SlideNodes } from "../editor/preview/SlideCanvas.js";

export interface FieldMarkProps {
  frame: RefObject<HTMLDivElement | null>;
  nodes: RefObject<SlideNodes | null>;
  offset: number;
  label: string;
  layout: unknown;
}

export function FieldMark({ frame, nodes, offset, label, layout }: FieldMarkProps) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const mark = ref.current;
    const origin = frame.current;
    const block = nodes.current?.get(offset);
    if (!mark || !origin || !block) return;
    const at = origin.getBoundingClientRect();
    const rect = block.getBoundingClientRect();
    const above = rect.top - at.top >= mark.offsetHeight + 6;
    mark.style.left = `${rect.left - at.left}px`;
    mark.style.top = `${above ? rect.top - at.top - 6 : rect.bottom - at.top + mark.offsetHeight + 6}px`;
    mark.style.visibility = "visible";
  }, [frame, nodes, offset, layout]);

  return (
    <div ref={ref} className="invisible absolute top-0 left-0 z-pane -translate-y-full">
      <Mark tone="ink" className="bg-paper px-snug py-[2px]">
        {label}
      </Mark>
    </div>
  );
}
