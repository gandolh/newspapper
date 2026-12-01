import { useEffect, useState } from "react";
import { Icon } from "./ui";
import { withBase } from "../lib/base";
import { cn } from "../lib/cn";

type Status = "up" | "down";

export function ApiHealthDot() {
  const [status, setStatus] = useState<Status>("up");

  async function check() {
    try {
      const res = await fetch(withBase("/api/health"), {
        signal: AbortSignal.timeout(5000),
      });
      setStatus(res.ok ? "up" : "down");
    } catch {
      setStatus("down");
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void check();
    const id = setInterval(() => void check(), 30_000);
    return () => clearInterval(id);
  }, []);

  const down = status === "down";
  const label = down ? "API offline" : "API online";
  const word = down ? "API down" : "API up";

  return (
    <span
      className={cn(
        "inline-flex items-center gap-[6px] font-chrome text-body leading-body font-semibold phone:text-hint",
        down ? "text-grease" : "text-graphite",
      )}
      title={label}
    >
      <Icon name="pulse" className={down ? "text-grease" : "text-process-blue"} />
      {word}
    </span>
  );
}
