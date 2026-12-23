import { useCallback, useMemo, type ReactNode } from "react";
import { Toast } from "@base-ui/react/toast";
import { cn } from "../../lib/cn";
import { Icon } from "./Icon";

export type ToastVariant = "success" | "error" | "info";

export interface ToastItem {
  id: string;
  message: string;
  variant: ToastVariant;
}

export interface ToastAction {
  label: string;
  onClick: () => void;
}

interface ToastContextValue {
  addToast: (message: string, variant?: ToastVariant, duration?: number, action?: ToastAction) => string;
  closeToast: (id: string) => void;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  return (
    <Toast.Provider>
      {children}
      <Toast.Portal>
        <Toast.Viewport className="fixed right-card bottom-card z-toast flex w-[calc(100vw-var(--spacing-card)*2)] max-w-[calc(var(--spacing-unit)*15)] flex-col gap-half phone:bottom-[calc(var(--bottom-bar-h)+var(--spacing-card))]">
          <ToastList />
        </Toast.Viewport>
      </Toast.Portal>
    </Toast.Provider>
  );
}

export function useToast(): ToastContextValue {
  const { add, close } = Toast.useToastManager();
  const addToast = useCallback(
    (message: string, variant: ToastVariant = "info", duration = 4000, action?: ToastAction) =>
      add({
        actionProps: action && { children: action.label, onClick: action.onClick },
        title: message,
        type: variant,
        timeout: variant === "error" ? 0 : duration,
        priority: variant === "error" ? "high" : "low",
      }),
    [add],
  );
  return useMemo(() => ({ addToast, closeToast: close }), [addToast, close]);
}

const MARKS: Record<ToastVariant, string> = {
  success: "Done",
  error: "Failed",
  info: "Note",
};

function ToastList() {
  const { toasts } = Toast.useToastManager();
  return toasts.map((toast) => {
    const variant: ToastVariant = (toast.type as ToastVariant) ?? "info";
    return (
      <Toast.Root
        key={toast.id}
        toast={toast}
        className={cn("flex items-start gap-snug bg-graphite p-snug text-board shadow-waxed")}
      >
        <span className="shrink-0 font-chrome text-label leading-label font-bold" aria-hidden="true">
          {MARKS[variant] ?? "Note"}
        </span>
        <Toast.Title className="min-w-0 flex-1 text-body leading-body font-medium" />
        <Toast.Action className="shrink-0 cursor-pointer border-none bg-transparent p-0 font-chrome text-body leading-body font-semibold text-board underline decoration-1 underline-offset-[3px] hover:opacity-80 phone:-my-[12px] phone:min-h-[44px]" />
        <Toast.Close
          className="flex shrink-0 cursor-pointer items-center justify-center border-none bg-transparent p-[2px] text-board hover:opacity-80"
          aria-label="Dismiss"
        >
          <Icon name="close" />
        </Toast.Close>
      </Toast.Root>
    );
  });
}
