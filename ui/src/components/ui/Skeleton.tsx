import type { CSSProperties } from "react";
import { cn } from "../../lib/cn";

export interface SkeletonProps {
  width?: number | string;
  height?: number | string;
  className?: string;
  style?: CSSProperties;
}

export function Skeleton({ width = "100%", height = 26, className, style }: SkeletonProps) {
  return (
    <div
      className={cn(
        "bg-board bg-[repeating-linear-gradient(to_bottom,transparent_0_22px,var(--color-hairline)_22px_23px)] shadow-[0_0_0_1px_var(--color-hairline)]",
        className,
      )}
      style={{ width, height, ...style }}
      aria-hidden="true"
    />
  );
}
