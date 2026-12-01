import { Button, Icon } from "../ui";

export function BackControl({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <Button variant="secondary" className="hidden self-start reader-narrow:inline-flex" onClick={onClick}>
      <Icon name="back" />
      {label}
    </Button>
  );
}
