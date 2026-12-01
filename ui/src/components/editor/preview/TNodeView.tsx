import type { CSSProperties, PointerEvent, ReactNode } from "react";
import { useDrag } from "@use-gesture/react";
import type { TNode, Theme } from "@newspapper/core/templates";
import { sourceOffsetOf, styleWithoutStamp } from "./compileTraced.js";
import { childrenOf, resolveTolerant, toReactStyle } from "./resolve.js";
import { cn } from "../../../lib/cn";

export interface NodeGestures {
  onSelect: (offset: number) => void;
  onDragStart: (offset: number) => void;
  onDragMove: (x: number, y: number) => void;
  onDragEnd: () => void;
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

  const bind = useDrag(
    (state) => {
      if (offset === null) return;
      if (state.tap) {
        gestures.onSelect(offset);
        return;
      }
      if (state.first) gestures.onDragStart(offset);
      if (state.active) gestures.onDragMove(state.xy[0], state.xy[1]);
      if (state.last) gestures.onDragEnd();
    },
    { filterTaps: true, pointer: { keys: false } },
  );

  const className = cn(
    "-outline-offset-2",
    offset !== null && "cursor-pointer touch-none hover:outline-1 hover:outline-graphite-tint hover:outline-dashed",
    selected &&
      "shadow-lifted outline-2 outline-graphite outline-solid hover:outline-2 hover:outline-graphite hover:outline-solid",
    problems.length > 0 &&
      "bg-rubylith-wash outline-2 outline-rubylith outline-dashed hover:bg-rubylith-wash hover:outline-2 hover:outline-rubylith hover:outline-dashed",
  );

  const bound = offset === null ? {} : bind();
  const shared = {
    ...bound,
    onPointerDown: (event: PointerEvent<HTMLDivElement>) => {
      if (offset === null) return;
      event.stopPropagation();
      bound.onPointerDown?.(event);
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
