import type { ReactNode } from "react";
import { cn } from "../../lib/cn";

export interface EmptyStateProps {
  title: string;
  hint?: ReactNode;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ title, hint, action, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex min-h-[calc(var(--spacing-unit)*9)] flex-col items-start justify-center gap-tight p-[20px] text-left",
        className,
      )}
    >
      <h2 className="font-chrome text-head leading-head font-extrabold text-graphite-deep wdth-head">{title}</h2>
      {hint && <p className="max-w-[44ch] text-body leading-body text-graphite-soft">{hint}</p>}
      {action && <div className="mt-tight">{action}</div>}
    </div>
  );
}
