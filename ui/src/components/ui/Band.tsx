import { createContext, useContext, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cn } from "../../lib/cn";
import { Icon } from "./Icon";

const BandSlot = createContext<HTMLElement | null>(null);

export function BandProvider({ slot, children }: { slot: HTMLElement | null; children: ReactNode }) {
  return <BandSlot.Provider value={slot}>{children}</BandSlot.Provider>;
}

export function useBandSlot(): [HTMLElement | null, (el: HTMLElement | null) => void] {
  return useState<HTMLElement | null>(null);
}

export interface DocBarProps {
  children: ReactNode;
  className?: string;
}

export function DocBar({ children, className }: DocBarProps) {
  const slot = useContext(BandSlot);
  const bar = (
    <div
      className={cn(
        "flex flex-wrap items-center gap-x-[20px] gap-y-snug px-gutter py-[10px] phone:flex-col phone:items-stretch phone:gap-tight phone:px-card phone:pt-[10px] phone:pb-snug",
        className,
      )}
    >
      {children}
    </div>
  );
  return slot ? createPortal(bar, slot) : bar;
}

export function BoardTitle({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <h1
      className={cn(
        "min-w-0 font-chrome text-board-title leading-board-title font-extrabold tracking-board-title text-balance text-graphite-deep wdth-title phone:text-[22px] phone:leading-[26px]",
        className,
      )}
    >
      {children}
    </h1>
  );
}

export interface EditableTitleProps {
  value: string;
  fallback: string;
  label: string;
  disabled?: boolean;
  onCommit: (next: string) => void;
  className?: string;
}

const TITLE_TYPE =
  "font-chrome text-board-title leading-board-title font-extrabold tracking-board-title text-graphite-deep wdth-title phone:text-[22px] phone:leading-[26px]";

export function EditableTitle({ value, fallback, label, disabled, onCommit, className }: EditableTitleProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const cancelled = useRef(false);

  const finish = (commit: boolean): void => {
    const next = draft?.trim() ?? "";
    setDraft(null);
    if (commit && next && next !== value) onCommit(next);
    requestAnimationFrame(() => button.current?.focus());
  };

  return (
    <h1 className={cn("min-w-0", className)}>
      {draft === null ? (
        <button
          ref={button}
          type="button"
          disabled={disabled}
          aria-label={`${label}: ${value || fallback}`}
          className={cn(
            TITLE_TYPE,
            "group flex min-h-(--target) w-full max-w-full cursor-text items-center gap-tight border-0 bg-transparent px-[4px] text-left text-balance outline-1 -outline-offset-1 outline-transparent outline-dashed hover:outline-graphite-tint focus-visible:outline-2 focus-visible:outline-process-blue focus-visible:outline-solid disabled:cursor-default",
          )}
          onClick={() => {
            cancelled.current = false;
            setDraft(value);
          }}
        >
          <span className="min-w-0">{value || fallback}</span>
          <Icon
            name="pencil"
            className="shrink-0 text-graphite-soft opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"
          />
        </button>
      ) : (
        <input
          autoFocus
          aria-label={label}
          value={draft}
          className={cn(
            TITLE_TYPE,
            "min-h-(--target) w-full min-w-0 border-0 bg-transparent px-[4px] outline-1 -outline-offset-1 outline-graphite-tint outline-dashed focus-visible:outline-2 focus-visible:outline-process-blue focus-visible:outline-solid",
          )}
          onChange={(event) => setDraft(event.target.value)}
          onFocus={(event) => event.currentTarget.select()}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              cancelled.current = true;
              finish(true);
            } else if (event.key === "Escape") {
              event.preventDefault();
              cancelled.current = true;
              finish(false);
            }
          }}
          onBlur={() => {
            if (cancelled.current) return;
            const next = draft.trim();
            setDraft(null);
            if (next && next !== value) onCommit(next);
          }}
        />
      )}
    </h1>
  );
}
