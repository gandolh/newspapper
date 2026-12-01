import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "../../lib/cn";
import { Icon, type IconName } from "./Icon";

export const WAX = "bg-wax text-wax-ink shadow-[-0.35em_0_0_var(--color-wax),0.35em_0_0_var(--color-wax)]";
export const HATCH = "relative after:pointer-events-none after:absolute after:inset-0 after:bg-(image:--hatch)";

export type MarkTone = "dim" | "ink" | "rubylith" | "blue";

export interface MarkProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: MarkTone;
  icon?: IconName;
  children: ReactNode;
}

const TONE: Record<MarkTone, string> = {
  dim: "text-graphite-soft",
  ink: "text-graphite",
  rubylith: "text-grease",
  blue: "text-process-blue",
};

export function Mark({ tone = "dim", icon, children, className, ...rest }: MarkProps) {
  const cls = cn(
    "inline-flex items-center gap-[6px] font-chrome text-label leading-label font-semibold tracking-label whitespace-nowrap",
    TONE[tone],
    className,
  );
  return (
    <span className={cls} {...rest}>
      {icon && <Icon name={icon} />}
      {children}
    </span>
  );
}

export function Stamp({ children = "Published", className, ...rest }: Partial<MarkProps>) {
  return (
    <span
      className={cn(
        "inline-flex origin-center -rotate-7 items-center border-2 border-rubylith bg-transparent px-[7px] py-[2px] font-chrome text-label leading-label font-bold tracking-label whitespace-nowrap text-grease",
        className,
      )}
      {...rest}
    >
      {children}
    </span>
  );
}

export function TissueCorner({ title = "Draft" }: { title?: string }) {
  return (
    <span
      className="pointer-events-none absolute top-0 right-0 size-unit bg-[linear-gradient(225deg,var(--color-board)_0_50%,var(--color-tissue-edge)_50%_100%)]"
      title={title}
      aria-hidden="true"
    />
  );
}

export function HeldOut({
  children,
  hatch = false,
  className,
  ...rest
}: { children: ReactNode; hatch?: boolean } & HTMLAttributes<HTMLDivElement>) {
  const cls = cn(
    hatch ? HATCH : "relative after:pointer-events-none after:absolute after:inset-0 after:bg-rubylith-wash",
    className,
  );
  return (
    <div className={cls} {...rest}>
      {children}
    </div>
  );
}

const CROP_CORNER = {
  tl: "top-[-6px] left-[-6px] border-t border-l",
  tr: "top-[-6px] right-[-6px] border-t border-r",
  bl: "bottom-[-6px] left-[-6px] border-b border-l",
  br: "right-[-6px] bottom-[-6px] border-r border-b",
} as const;
const CROP_CORNER_SMALL = {
  tl: "top-[-5px] left-[-5px] border-t border-l",
  tr: "top-[-5px] right-[-5px] border-t border-r",
  bl: "bottom-[-5px] left-[-5px] border-b border-l",
  br: "right-[-5px] bottom-[-5px] border-r border-b",
} as const;

export function CropMarks({ small = false }: { small?: boolean }) {
  return (
    <span className="pointer-events-none absolute inset-0" aria-hidden="true">
      {(["tl", "tr", "bl", "br"] as const).map((corner) => (
        <span
          key={corner}
          className={cn(
            "absolute border-graphite",
            small ? "size-[9px]" : "size-[14px]",
            (small ? CROP_CORNER_SMALL : CROP_CORNER)[corner],
          )}
        />
      ))}
    </span>
  );
}

const REGISTER_CORNER = {
  tl: "top-[6px] left-[12px]",
  tr: "top-[6px] right-[12px]",
  bl: "bottom-[12px] left-[12px]",
  br: "right-[12px] bottom-[12px]",
} as const;

export function RegisterTargets() {
  return (
    <span className="pointer-events-none absolute inset-0 text-graphite-soft max-[1279px]:hidden" aria-hidden="true">
      {(["tl", "tr", "bl", "br"] as const).map((corner) => (
        <svg
          key={corner}
          viewBox="0 0 24 24"
          width="22"
          height="22"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.2"
          className={cn("absolute", REGISTER_CORNER[corner])}
        >
          <circle cx="12" cy="12" r="6" />
          <path d="M12 1v22M1 12h22" />
        </svg>
      ))}
    </span>
  );
}

export interface FindingProps {
  where?: ReactNode;
  children: ReactNode;
  muted?: boolean;
}

export function Finding({ where, children, muted = false }: FindingProps) {
  return (
    <span className="relative flex items-start gap-half py-hair">
      <span
        className={cn(
          "relative mt-[3px] h-[12px] shrink-0 grow-0 basis-unit",
          "before:absolute before:top-[5px] before:right-[5px] before:left-0 before:h-[2px]",
          "after:absolute after:top-px after:right-0 after:border-[5px] after:border-r-0 after:border-transparent",
          muted ? "before:bg-graphite-tint after:border-l-graphite-tint" : "before:bg-grease after:border-l-grease",
        )}
        aria-hidden="true"
      />
      <span className="flex min-w-0 flex-col gap-[2px] text-left">
        {where && (
          <span className="font-chrome text-label leading-label font-semibold tracking-label text-graphite-soft">
            {where}
          </span>
        )}
        <span
          className={cn("font-chrome text-hint leading-hint font-medium", muted ? "text-graphite-soft" : "text-grease")}
        >
          {children}
        </span>
      </span>
    </span>
  );
}
