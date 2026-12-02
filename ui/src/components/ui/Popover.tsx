import { Popover as BasePopover } from "@base-ui/react/popover";
import type { ComponentProps, ReactElement, ReactNode } from "react";
import { cn } from "../../lib/cn";

export interface PopoverProps {
  trigger: ReactElement;
  title?: ReactNode;
  children: ReactNode;
  side?: ComponentProps<typeof BasePopover.Positioner>["side"];
  align?: ComponentProps<typeof BasePopover.Positioner>["align"];
  className?: string;
}

export function Popover({ trigger, title, children, side = "bottom", align = "start", className }: PopoverProps) {
  return (
    <BasePopover.Root modal={false}>
      <BasePopover.Trigger render={trigger} />
      <BasePopover.Portal>
        <BasePopover.Positioner
          side={side}
          align={align}
          sideOffset={4}
          collisionPadding={8}
          className="z-popup outline-none"
        >
          <BasePopover.Popup
            className={cn(
              "max-h-(--available-height) w-[340px] max-w-(--available-width) overflow-y-auto border border-tissue-edge bg-paper p-card shadow-waxed outline-none",
              className,
            )}
          >
            {title && (
              <BasePopover.Title className="mb-snug font-chrome text-section leading-section font-extrabold text-graphite-deep wdth-head">
                {title}
              </BasePopover.Title>
            )}
            {children}
          </BasePopover.Popup>
        </BasePopover.Positioner>
      </BasePopover.Portal>
    </BasePopover.Root>
  );
}
