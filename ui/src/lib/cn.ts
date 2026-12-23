import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

const twMerge = extendTailwindMerge<"wdth">({
  extend: {
    theme: {
      text: ["board-title", "head", "section", "brand", "body", "hint", "label", "galley", "input-phone"],
      leading: ["board-title", "head", "section", "body", "hint", "label", "galley"],
      tracking: ["board-title", "brand", "label"],
      shadow: ["waxed", "lifted", "hinged"],
      font: ["chrome", "galley", "slide"],
      spacing: ["hair", "half", "unit", "double", "tight", "snug", "card", "column", "gutter"],
      container: ["content", "narrow"],
    },
    classGroups: {
      z: [{ z: ["pane", "sticky", "ghost", "overlay", "dialog", "popup", "toast"] }],
      wdth: [{ wdth: ["title", "head", "brand", "narrow"] }],
    },
  },
  override: {
    conflictingClassGroups: { "font-size": [] },
  },
});

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
