import { Button, Icon } from "../ui";

export function ChangedElsewhere({ onLoad, onKeep }: { onLoad: () => void; onKeep: () => void }) {
  return (
    <div
      role="alert"
      className="mx-gutter mt-card flex items-center gap-tight border border-grease bg-paper px-card py-snug phone:mx-card phone:mt-tight phone:flex-wrap phone:gap-y-snug"
    >
      <p className="m-0 flex flex-1 items-center gap-[6px] font-chrome text-body leading-body font-semibold text-graphite phone:basis-full">
        <Icon name="alert" className="text-grease" />
        This post was changed somewhere else.
      </p>
      <Button size="sm" className="phone:flex-1" onClick={onLoad}>
        Load the newer text
      </Button>
      <Button size="sm" variant="secondary" className="phone:flex-1" onClick={onKeep}>
        Keep mine
      </Button>
    </div>
  );
}
