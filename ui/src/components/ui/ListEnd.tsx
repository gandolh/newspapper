import { useLayoutEffect, useRef } from "react";
import { cn } from "../../lib/cn";
import { Button } from "./Button";
import { HATCH, Mark } from "./Marks";

export interface ListEndProps {
  count: number;
  more: boolean;
  grown: boolean;
  loading: boolean;
  onLoadMore: () => void;
  endText?: string;
}

export function ListEnd({ count, more, grown, loading, onLoadMore, endText }: ListEndProps) {
  const endRef = useRef<HTMLDivElement>(null);
  const pressed = useRef(false);

  useLayoutEffect(() => {
    if (more || !pressed.current) return;
    pressed.current = false;
    if (document.activeElement === document.body) endRef.current?.focus({ preventScroll: true });
  }, [more]);

  if (more) {
    return (
      <div className="flex justify-center py-snug">
        <Button
          variant="secondary"
          className={cn("min-w-[120px]", loading && ["cursor-wait", HATCH])}
          aria-disabled={loading}
          onClick={() => {
            if (loading) return;
            pressed.current = true;
            onLoadMore();
          }}
        >
          {loading ? "Working" : "Load more"}
        </Button>
      </div>
    );
  }

  if (!grown) return null;
  return (
    <div className="flex justify-center py-snug">
      <div ref={endRef} tabIndex={-1}>
        <Mark>{endText ?? `End of the list · ${count} loaded`}</Mark>
      </div>
    </div>
  );
}
