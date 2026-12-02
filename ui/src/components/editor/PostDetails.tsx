import { WZD_HEAD_FIELDS } from "@newspapper/core/wizard";
import { cn } from "../../lib/cn";
import { Button, Popover } from "../ui";
import { DraftField } from "./DraftField.js";

const LABELS: Record<string, string> = {
  description: "Description",
  keywords: "Keywords",
  date: "Date",
  caption: "Caption",
  hashtags: "Hashtags",
};

const DETAIL_FIELDS = WZD_HEAD_FIELDS.filter((field) => field !== "title");

export interface PostDetailsProps {
  head: Record<string, string | undefined>;
  disabled: boolean;
  onSetHead: (field: string, value: string) => void;
  className?: string;
}

export function PostDetails({ head, disabled, onSetHead, className }: PostDetailsProps) {
  return (
    <Popover
      title="Post details"
      className="phone:w-[calc(100vw-16px)]"
      trigger={
        <Button variant="secondary" className={cn("shrink-0", className)}>
          Post details
        </Button>
      }
    >
      <p className="mb-snug font-chrome text-hint leading-[18px] font-medium text-graphite-soft">
        The <code>&lt;head&gt;</code> block. Description and keywords also drive the saved post's index columns.
      </p>
      <div className="flex flex-col gap-[6px]">
        {DETAIL_FIELDS.map((field) => (
          <DraftField
            key={field}
            label={LABELS[field] ?? field}
            value={head[field] ?? ""}
            disabled={disabled}
            multiline={field === "caption" || field === "description"}
            className={field === "description" ? "min-h-[44px]" : undefined}
            onCommit={(next) => onSetHead(field, next)}
          />
        ))}
      </div>
    </Popover>
  );
}
