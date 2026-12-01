import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import { Toggle } from "@base-ui/react/toggle";
import { ToggleGroup } from "@base-ui/react/toggle-group";
import { cn } from "../../lib/cn";
import { FIELD_LABEL } from "./fieldLooks";

export interface ChipOption {
  value: string;
  label?: string;
}

export interface ChipRowProps {
  options: ChipOption[];
  value: string | null;
  onValueChange: (value: string) => void;
  label?: string;
  hint?: string;
  disabled?: boolean;
  kind: "filter" | "picker";
  equal?: boolean;
  wrap?: boolean;
  pad?: "hair" | "half";
  ariaLabel?: string;
  className?: string;
  id?: string;
}

export function ChipRow({
  options,
  value,
  onValueChange,
  label,
  hint,
  disabled,
  kind,
  equal,
  wrap,
  pad = "half",
  ariaLabel,
  className,
  id,
}: ChipRowProps) {
  const rowId = id ?? label?.toLowerCase().replace(/\s+/g, "-");
  const hintId = hint && rowId ? `${rowId}-hint` : undefined;
  const labelId = label && rowId ? `${rowId}-label` : undefined;

  const rowCls = cn("flex gap-[6px]", wrap && "flex-wrap");
  const chipCls = cn(
    "h-[32px] cursor-pointer appearance-none border border-field-edge bg-paper px-snug font-chrome text-hint leading-hint font-bold whitespace-nowrap text-graphite phone:h-(--target)",
    "hover:border-graphite",
    "data-checked:border-graphite data-checked:bg-graphite data-checked:text-board data-pressed:border-graphite data-pressed:bg-graphite data-pressed:text-board",
    "disabled:pointer-events-none disabled:cursor-not-allowed data-disabled:pointer-events-none data-disabled:cursor-not-allowed",
    "data-disabled:not-data-checked:not-data-pressed:border-dashed data-disabled:not-data-checked:not-data-pressed:border-graphite-tint data-disabled:not-data-checked:not-data-pressed:bg-(image:--hatch) data-disabled:not-data-checked:not-data-pressed:text-graphite-soft",
    pad === "hair" && "px-tight",
    equal && "min-w-0 flex-[1_1_0] overflow-hidden px-0 text-ellipsis",
  );
  const groupProps = {
    className: rowCls,
    disabled,
    "aria-label": ariaLabel,
    "aria-labelledby": ariaLabel ? undefined : labelId,
    "aria-describedby": hintId,
  } as const;

  return (
    <div className={cn("flex flex-col gap-hair", className)}>
      {label && (
        <span className={FIELD_LABEL} id={labelId}>
          {label}
        </span>
      )}
      {kind === "filter" ? (
        <RadioGroup
          {...groupProps}
          value={value}
          onValueChange={(next) => {
            if (typeof next === "string") onValueChange(next);
          }}
        >
          {options.map((option) => (
            <Radio.Root
              key={option.value}
              value={option.value}
              className={chipCls}
              nativeButton
              render={<button type="button" />}
            >
              {option.label ?? option.value}
            </Radio.Root>
          ))}
        </RadioGroup>
      ) : (
        <ToggleGroup
          {...groupProps}
          value={value === null ? [] : [value]}
          onValueChange={(next) => {
            const chosen = next[0];
            if (chosen !== undefined && chosen !== value) onValueChange(chosen);
          }}
        >
          {options.map((option) => (
            <Toggle key={option.value} value={option.value} className={chipCls}>
              {option.label ?? option.value}
            </Toggle>
          ))}
        </ToggleGroup>
      )}
      {hint && (
        <span id={hintId} className="font-chrome text-label leading-label font-medium text-graphite-soft">
          {hint}
        </span>
      )}
    </div>
  );
}
