import { useLayoutEffect, useState, type RefObject } from "react";
import type { TNode, Theme } from "@newspapper/core/templates";

const UNSEEN_PX = 1;

let pen: CanvasRenderingContext2D | null = null;

function spaceUnderInk(words: string, element: Element): number {
  pen ??= document.createElement("canvas").getContext("2d");
  if (!pen) return 0;
  const style = getComputedStyle(element);
  pen.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  const drawn = pen.measureText(style.textTransform === "uppercase" ? words.toUpperCase() : words);
  return drawn.fontBoundingBoxDescent - drawn.actualBoundingBoxDescent;
}

function lastLine(text: Text): string {
  const range = document.createRange();
  range.selectNodeContents(text);
  const line = [...range.getClientRects()].at(-1);
  if (!line) return "";
  let start = text.length;
  while (start > 0) {
    range.setStart(text, start - 1);
    if (range.getBoundingClientRect().top < line.top - line.height / 4) break;
    start -= 1;
  }
  return text.data.slice(start);
}

function isCut(text: Text, slide: DOMRect, scale: number): boolean {
  const range = document.createRange();
  range.selectNodeContents(text);
  if (range.getClientRects().length === 0 || !text.parentElement) return false;
  const box = range.getBoundingClientRect();
  const unseen = UNSEEN_PX * scale;
  if (box.right > slide.right + unseen) return true;
  if (box.bottom <= slide.bottom + unseen) return false;
  return box.bottom - spaceUnderInk(lastLine(text), text.parentElement) * scale > slide.bottom + unseen;
}

function hasCutText(slide: HTMLElement): boolean {
  const box = slide.getBoundingClientRect();
  const scale = box.height / slide.offsetHeight;
  const texts = document.createTreeWalker(slide, NodeFilter.SHOW_TEXT);
  while (texts.nextNode()) {
    if (isCut(texts.currentNode as Text, box, scale)) return true;
  }
  return false;
}

function sameSlides(a: ReadonlySet<number>, b: ReadonlySet<number>): boolean {
  return a.size === b.size && [...a].every((i) => b.has(i));
}

export function useCutSlides(
  frames: RefObject<(HTMLElement | null)[]>,
  slides: readonly TNode[],
  theme: Theme | null,
): ReadonlySet<number> {
  const [cut, setCut] = useState<ReadonlySet<number>>(() => new Set());

  useLayoutEffect(() => {
    const measure = (): void => {
      const now = new Set<number>();
      slides.forEach((_, i) => {
        const slide = frames.current[i]?.querySelector<HTMLElement>("[data-wzd-offset]");
        if (slide && hasCutText(slide)) now.add(i);
      });
      if (document.fonts?.status === "loading") return;
      setCut((before) => (sameSlides(before, now) ? before : now));
    };
    measure();
    document.fonts?.addEventListener("loadingdone", measure);
    return () => document.fonts?.removeEventListener("loadingdone", measure);
  }, [frames, slides, theme]);

  return cut;
}
