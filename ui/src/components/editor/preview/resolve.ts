import { resolveStyle } from "@newspapper/core/templates";
import type { TNode, TStyle, Theme } from "@newspapper/core/templates";
import { sourceOffsetOf, styleWithoutStamp } from "./compileTraced.js";

export interface ResolvedStyle {
  css: Record<string, string>;
  problems: string[];
}

export function resolveTolerant(style: TStyle, theme: Theme): ResolvedStyle {
  try {
    return { css: resolveStyle(style, theme), problems: [] };
  } catch {
    return resolvePerDeclaration(style, theme);
  }
}

function resolvePerDeclaration(style: TStyle, theme: Theme): ResolvedStyle {
  const css: Record<string, string> = {};
  const problems: string[] = [];
  const keys = ["typography", ...Object.keys(style).filter((k) => k !== "typography")];
  for (const key of keys) {
    if (!(key in style)) continue;
    const value = style[key];
    if (value === undefined) continue;
    try {
      Object.assign(css, resolveStyle({ [key]: value }, theme));
    } catch (err) {
      problems.push(err instanceof Error ? err.message : String(err));
    }
  }
  return { css, problems };
}

const CUSTOM = /^--/;

export function toReactStyle(css: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(css)) {
    out[CUSTOM.test(key) ? key : key.replace(/-([a-z])/g, (_m, c: string) => c.toUpperCase())] = value;
  }
  return out;
}

export function childrenOf(node: TNode): TNode[] {
  if (node.kind === "box") return node.children ?? [];
  if (node.kind === "repeat") return node.children;
  return [];
}

export interface StyleProblem {
  offset: number | null;
  problems: string[];
}

export function collectStyleProblems(nodes: readonly TNode[], theme: Theme): StyleProblem[] {
  const out: StyleProblem[] = [];
  const visit = (node: TNode): void => {
    const { problems } = resolveTolerant(styleWithoutStamp(node), theme);
    if (problems.length) out.push({ offset: sourceOffsetOf(node), problems });
    childrenOf(node).forEach(visit);
  };
  nodes.forEach(visit);
  return out;
}
