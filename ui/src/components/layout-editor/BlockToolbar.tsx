import { useLayoutEffect, useRef, type RefObject } from "react";
import { Button, Icon } from "../ui";
import type { SlideNodes } from "../editor/preview/SlideCanvas.js";

export interface BlockToolbarProps {
  frame: RefObject<HTMLDivElement | null>;
  nodes: RefObject<SlideNodes | null>;
  offset: number;
  layout: unknown;
  onDuplicate: () => void;
  onDelete: () => void;
}

export function BlockToolbar({ frame, nodes, offset, layout, onDuplicate, onDelete }: BlockToolbarProps) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const bar = ref.current;
    const origin = frame.current;
    const block = nodes.current?.get(offset);
    if (!bar || !origin || !block) return;
    const at = origin.getBoundingClientRect();
    const rect = block.getBoundingClientRect();
    const room = rect.top - (origin.parentElement?.getBoundingClientRect().top ?? at.top);
    const above = room >= bar.offsetHeight;
    bar.style.left = `${rect.right - at.left}px`;
    bar.style.top = `${above ? rect.top - at.top : rect.bottom - at.top + bar.offsetHeight + 6}px`;
    bar.style.visibility = "visible";
  }, [frame, nodes, offset, layout]);

  return (
    <div
      ref={ref}
      role="group"
      aria-label="Selected block"
      className="invisible absolute top-0 left-0 z-pane flex -translate-x-full -translate-y-full gap-[4px] pb-[6px]"
    >
      <Button size="sm" variant="secondary" className="bg-paper" onClick={onDuplicate}>
        Duplicate
      </Button>
      <Button size="sm" variant="secondary" className="bg-paper" onClick={onDelete}>
        <Icon name="trash" />
        Delete
      </Button>
    </div>
  );
}
