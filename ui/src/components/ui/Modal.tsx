import { useRef, type ReactNode } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { DIALOG_LOOKS } from "./dialogLooks";
import { Icon } from "./Icon";

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  width?: number | string;
  dismissOnBackdrop?: boolean;
}

const FIELDS = "input:not(:disabled):not([type=file]), select:not(:disabled), textarea:not(:disabled)";
const BUTTONS = "button:not(:disabled)";

export function Modal({ open, onClose, title, children, width = 480, dismissOnBackdrop = true }: ModalProps) {
  const popupRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);

  return (
    <Dialog.Root
      open={open}
      disablePointerDismissal={!dismissOnBackdrop}
      onOpenChange={(nextOpen, details) => {
        if (nextOpen) return;
        if (details.reason === "escape-key" && details.event.defaultPrevented) return;
        onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className={DIALOG_LOOKS.backdrop} />
        <Dialog.Popup
          ref={popupRef}
          className={DIALOG_LOOKS.popup}
          style={{ width: typeof width === "number" ? `${width}px` : width }}
          initialFocus={() =>
            popupRef.current?.querySelector<HTMLElement>("[data-autofocus]") ??
            bodyRef.current?.querySelector<HTMLElement>(FIELDS) ??
            bodyRef.current?.querySelector<HTMLElement>(BUTTONS) ??
            popupRef.current ??
            true
          }
        >
          <div className={DIALOG_LOOKS.header}>
            <Dialog.Title className={DIALOG_LOOKS.title}>{title}</Dialog.Title>
            <Dialog.Close
              className="flex size-[32px] cursor-pointer items-center justify-center border border-transparent bg-transparent text-graphite-soft hover:border-field-edge hover:text-graphite phone:size-(--target)"
              aria-label="Close dialog"
            >
              <Icon name="close" />
            </Dialog.Close>
          </div>
          <div ref={bodyRef} className={DIALOG_LOOKS.body}>
            {children}
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
