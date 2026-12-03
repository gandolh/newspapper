import { useRef, type KeyboardEvent, type ReactNode } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { cn } from "../../lib/cn";
import { buttonClasses } from "./Button";

export interface FullScreenDialogProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  tools?: ReactNode;
  closeLabel?: string;
  onKeyDown?: (event: KeyboardEvent<HTMLDivElement>) => void;
  children: ReactNode;
}

export function FullScreenDialog({
  open,
  onClose,
  title,
  tools,
  closeLabel = "Done",
  onKeyDown,
  children,
}: FullScreenDialogProps) {
  const popupRef = useRef<HTMLDivElement>(null);

  return (
    <Dialog.Root
      open={open}
      disablePointerDismissal
      onOpenChange={(nextOpen, details) => {
        if (nextOpen) return;
        if (details.reason === "escape-key" && details.event.defaultPrevented) return;
        onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Popup
          ref={popupRef}
          className="fixed inset-0 z-overlay flex flex-col bg-board outline-none"
          initialFocus={() =>
            popupRef.current?.querySelector<HTMLElement>("[data-autofocus]") ?? popupRef.current ?? true
          }
          onKeyDown={onKeyDown}
        >
          <div className="flex h-[56px] shrink-0 items-center gap-snug border-b border-hairline bg-paper px-card phone:h-[60px] phone:gap-tight phone:px-snug">
            <Dialog.Title className="m-0 font-galley text-section leading-section font-bold text-graphite-deep tabular-nums">
              {title}
            </Dialog.Title>
            {tools}
            <Dialog.Close className={cn(buttonClasses("primary"), "ml-auto")}>{closeLabel}</Dialog.Close>
          </div>
          <div className="flex min-h-0 flex-1 flex-col">{children}</div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
