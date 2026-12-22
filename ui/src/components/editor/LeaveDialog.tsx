import { useState } from "react";
import { ConfirmDialog } from "../ui";
import type { LeaveQuestion } from "./leaving";

const WORDS: Record<LeaveQuestion, { title: string; message: string }> = {
  failed: {
    title: "Your last changes aren't saved",
    message: "They could not be saved. If you leave now, they are lost.",
  },
  "signed-out": {
    title: "Your last changes aren't saved",
    message: `You are signed out, so they could not be saved. To keep them, stay and use the Sign in link beside "Signed out, not saved".`,
  },
  slow: {
    title: "Still saving",
    message: "Your last changes have not gone through yet. If you leave now, they may be lost.",
  },
};

export function LeaveDialog({
  question,
  onStay,
  onLeave,
}: {
  question: LeaveQuestion | null;
  onStay: () => void;
  onLeave: () => void;
}) {
  const [shown, setShown] = useState<LeaveQuestion>("failed");
  if (question && question !== shown) setShown(question);

  return (
    <ConfirmDialog
      open={question !== null}
      onClose={onStay}
      onConfirm={onLeave}
      {...WORDS[shown]}
      confirmLabel="Leave without saving"
      cancelLabel="Stay"
    />
  );
}
