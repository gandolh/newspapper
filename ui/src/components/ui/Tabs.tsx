import type { ReactNode } from "react";
import { Tabs as BaseTabs } from "@base-ui/react/tabs";
import { Button } from "./Button";

export interface TabOption<Value extends string> {
  value: Value;
  label: string;
}

export interface TabsProps<Value extends string> {
  value: Value;
  onValueChange: (value: Value) => void;
  tabs: readonly TabOption<Value>[];
  label: string;
  children: (value: Value) => ReactNode;
  className?: string;
  listClassName?: string;
  panelClassName?: string;
}

export function Tabs<Value extends string>({
  value,
  onValueChange,
  tabs,
  label,
  children,
  className,
  listClassName,
  panelClassName,
}: TabsProps<Value>) {
  return (
    <BaseTabs.Root
      className={className}
      value={value}
      onValueChange={(next) => {
        const chosen = tabs.find((tab) => tab.value === next);
        if (chosen) onValueChange(chosen.value);
      }}
    >
      <BaseTabs.List className={listClassName} aria-label={label} activateOnFocus>
        {tabs.map((tab) => (
          <BaseTabs.Tab
            key={tab.value}
            value={tab.value}
            render={(props, state) => (
              <Button variant={state.active ? "primary" : "secondary"} className="flex-1" {...props}>
                {tab.label}
              </Button>
            )}
          />
        ))}
      </BaseTabs.List>
      {tabs.map((tab) => (
        <BaseTabs.Panel key={tab.value} value={tab.value} className={panelClassName}>
          {children(tab.value)}
        </BaseTabs.Panel>
      ))}
    </BaseTabs.Root>
  );
}
