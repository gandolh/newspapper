import { useCallback, useImperativeHandle, useRef, type Ref } from "react";
import type { TNode, Theme } from "@newspapper/core/templates";
import { TNodeView, type NodeGestures } from "./TNodeView.js";

export const SLIDE_SIZE = 1080;

export type SlideNodes = ReadonlyMap<number, HTMLElement>;

export interface SlideCanvasProps {
  slide: TNode;
  theme: Theme;
  scale: number;
  selectedOffset: number | null;
  gestures: NodeGestures;
  nodes?: Ref<SlideNodes>;
}

export function SlideCanvas({ slide, theme, scale, selectedOffset, gestures, nodes }: SlideCanvasProps) {
  const registry = useRef(new Map<number, HTMLElement>());

  useImperativeHandle(nodes, () => registry.current, []);

  const registerNode = useCallback((offset: number, el: HTMLElement | null) => {
    if (el) registry.current.set(offset, el);
    else registry.current.delete(offset);
  }, []);

  const inner = SLIDE_SIZE * scale;

  return (
    <div
      className="relative shrink-0 overflow-hidden bg-slide-paper shadow-[0_0_0_1px_var(--color-hairline)]"
      style={{ width: inner, height: inner }}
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
    </div>
  );
}
