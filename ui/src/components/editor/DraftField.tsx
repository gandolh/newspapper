import { useState } from "react";
import { Input, Textarea } from "../ui";

export function DraftField({
  label,
  value,
  hint,
  multiline,
  singleLine,
  className,
  disabled,
  onCommit,
}: {
  label: string;
  value: string;
  hint?: string;
  multiline?: boolean;
  singleLine?: boolean;
  className?: string;
  disabled?: boolean;
  onCommit: (next: string) => void;
}) {
  const [draft, setDraft] = useState(value);

  const [lastValue, setLastValue] = useState(value);
  if (value !== lastValue) {
    setLastValue(value);
    setDraft(value);
  }

  const commit = (): void => {
    if (draft !== value) onCommit(draft);
  };

  if (multiline) {
    return (
      <Textarea
        label={label}
        hint={hint}
        value={draft}
        disabled={disabled}
        rows={2}
        className={className}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={
          singleLine
            ? (event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  event.currentTarget.blur();
                }
              }
            : undefined
        }
      />
    );
  }

  return (
    <Input
      label={label}
      hint={hint}
      value={draft}
      disabled={disabled}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          event.currentTarget.blur();
        }
      }}
    />
  );
}
