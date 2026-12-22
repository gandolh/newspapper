import { Button } from "./Button";
import { EmptyState } from "./EmptyState";

export interface LoadErrorProps {
  title: string;
  reason: string;
  onRetry: () => void;
}

export function LoadError({ title, reason, onRetry }: LoadErrorProps) {
  return (
    <div role="alert">
      <EmptyState title={title} hint={reason} action={<Button onClick={onRetry}>Try again</Button>} />
    </div>
  );
}
