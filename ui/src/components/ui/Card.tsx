import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "../../lib/cn";

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  padding?: "sm" | "md" | "lg" | "none";
}

const PADDING = { none: "p-0", sm: "p-tight", md: "p-card", lg: "p-double" } as const;

export function Card({ children, padding = "md", className, ...rest }: CardProps) {
  return (
    <div className={cn("relative bg-paper shadow-waxed", PADDING[padding], className)} {...rest}>
      {children}
    </div>
  );
}
