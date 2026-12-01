import { animate, utils } from "animejs";

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function compile(frame: HTMLElement | null): void {
  if (!frame) return;
  if (prefersReducedMotion()) {
    utils.set(frame, { opacity: 1, scale: 1 });
    return;
  }
  animate(frame, {
    opacity: [0.25, 1],
    scale: [1.014, 1],
    duration: 260,
    ease: "outQuad",
  });
}

export function hinge(sheet: HTMLElement | null): void {
  if (!sheet) return;
  if (prefersReducedMotion()) {
    utils.set(sheet, { rotateX: 0, opacity: 1 });
    return;
  }
  animate(sheet, {
    rotateX: [-11, 0],
    opacity: [0.55, 1],
    duration: 300,
    ease: "outCubic",
  });
}
