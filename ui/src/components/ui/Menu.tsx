import { Menu as BaseMenu } from "@base-ui/react/menu";
import type { ComponentProps, ReactElement, ReactNode } from "react";
import { cn } from "../../lib/cn";

type WithClass<P> = Omit<P, "className"> & { className?: string };

export interface MenuProps {
  trigger: ReactElement;
  children: ReactNode;
  align?: ComponentProps<typeof BaseMenu.Positioner>["align"];
  modal?: boolean;
}

export function Menu({ trigger, children, align = "end", modal = false }: MenuProps) {
  return (
    <BaseMenu.Root modal={modal}>
      <BaseMenu.Trigger render={trigger} />
      <BaseMenu.Portal>
        <BaseMenu.Positioner align={align} sideOffset={4} collisionPadding={8} className="z-popup outline-none">
          <BaseMenu.Popup className="max-h-(--available-height) min-w-[176px] overflow-y-auto bg-paper p-0 shadow-waxed outline-none">
            {children}
          </BaseMenu.Popup>
        </BaseMenu.Positioner>
      </BaseMenu.Portal>
    </BaseMenu.Root>
  );
}

export function MenuItem({ className, ...props }: WithClass<ComponentProps<typeof BaseMenu.Item>>) {
  return (
    <BaseMenu.Item
      {...props}
      className={cn(
        "flex h-[38px] cursor-pointer items-center gap-hair border-b border-hairline px-[12px] font-chrome text-body leading-body font-semibold text-graphite outline-none select-none last:border-b-0 data-disabled:cursor-not-allowed data-disabled:text-graphite-soft data-highlighted:not-data-disabled:bg-board phone:h-(--target)",
        className,
      )}
    />
  );
}
