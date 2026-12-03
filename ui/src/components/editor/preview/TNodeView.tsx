import type { CSSProperties, MouseEvent, PointerEvent, ReactNode } from "react";
import { useDrag } from "@use-gesture/react";
import type { TNode, Theme } from "@newspapper/core/templates";
import { sourceOffsetOf, styleWithoutStamp } from "./compileTraced.js";
import { childrenOf, resolveTolerant, toReactStyle } from "./resolve.js";
import { cn } from "../../../lib/cn";

export interface NodeDrag {
  onStart: (offset: number) => void;
  onMove: (x: number, y: number) => void;
  onEnd: () => void;
}

export interface NodeGestures {
  onSelect: (offset: number) => void;
  onOpen?: (offset: number) => void;
  drag?: NodeDrag;
}

export interface TNodeViewProps {
  node: TNode;
  theme: Theme;
  selectedOffset: number | null;
  gestures: NodeGestures;
  registerNode: (offset: number, el: HTMLElement | null) => void;
}

export function TNodeView(props: TNodeViewProps): ReactNode {
  const { node, theme, selectedOffset, gestures, registerNode } = props;
  const offset = sourceOffsetOf(node);
  const { css, problems } = resolveTolerant(styleWithoutStamp(node), theme);
  const selected = offset !== null && offset === selectedOffset;

  const drag = gestures.drag;

  const bind = useDrag(
    (state) => {
      if (offset === null || !drag) return;
      if (state.tap) {
        gestures.onSelect(offset);
        return;
      }
      if (state.first) drag.onStart(offset);
      if (state.active) drag.onMove(state.xy[0], state.xy[1]);
      if (state.last) drag.onEnd();
    },
    { filterTaps: true, pointer: { keys: false } },
  );

  const className = cn(
    "-outline-offset-2",
    offset !== null && "cursor-pointer hover:outline-1 hover:outline-graphite-tint hover:outline-dashed",
    offset !== null && drag && "touch-none",
    selected &&
      "shadow-lifted outline-2 outline-graphite outline-solid hover:outline-2 hover:outline-graphite hover:outline-solid",
    problems.length > 0 &&
      "bg-rubylith-wash outline-2 outline-rubylith outline-dashed hover:bg-rubylith-wash hover:outline-2 hover:outline-rubylith hover:outline-dashed",
  );

  const bound = offset === null || !drag ? {} : bind();
  const shared = {
    ...bound,
    onPointerDown: (event: PointerEvent<HTMLDivElement>) => {
      if (offset === null || !drag) return;
      event.stopPropagation();
      bound.onPointerDown?.(event);
    },
    onClick: (event: MouseEvent<HTMLDivElement>) => {
      if (offset === null || drag) return;
      event.stopPropagation();
      gestures.onSelect(offset);
    },
    onDoubleClick: (event: MouseEvent<HTMLDivElement>) => {
      if (offset === null || !gestures.onOpen) return;
      event.stopPropagation();
      gestures.onOpen(offset);
    },
    className,
    style: toReactStyle(css) as CSSProperties,
    "data-wzd-offset": offset ?? undefined,
    "data-wzd-warning": problems.length ? "" : undefined,
    title: problems.length ? problems.join("\n") : undefined,
    ref: (el: HTMLDivElement | null) => {
      if (offset !== null) registerNode(offset, el);
    },
  };

  if (node.kind === "text") {
    return (
      <div {...shared}>
        <span dangerouslySetInnerHTML={{ __html: node.text }} />
      </div>
    );
  }

  return (
    <div {...shared}>
      {childrenOf(node).map((child, i) => (
        <TNodeView
          key={i}
          node={child}
          theme={theme}
          selectedOffset={selectedOffset}
          gestures={gestures}
          registerNode={registerNode}
        />
      ))}
    </div>
  );
}
