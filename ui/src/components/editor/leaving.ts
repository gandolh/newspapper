import type { Go } from "../../router";

const LONGEST_WAIT_MS = 5_000;

export type LeaveQuestion = "failed" | "signed-out" | "slow";

export interface LeavingOptions {
  unsaved(): boolean;
  save(): void;
  ask(question: LeaveQuestion | null): void;
}

export interface Leaving {
  leave(go: Go): void;
  saved(): void;
  failed(question: LeaveQuestion): void;
  stay(): void;
  leaveAnyway(): Promise<void>;
  readonly givenUp: boolean;
}

export function createLeaving(options: LeavingOptions): Leaving {
  let waiting: Go | null = null;
  let patience: ReturnType<typeof setTimeout> | undefined;
  let givenUp = false;

  function stay(): void {
    clearTimeout(patience);
    waiting = null;
    options.ask(null);
  }

  function failed(question: LeaveQuestion): void {
    if (!waiting) return;
    clearTimeout(patience);
    options.ask(question);
  }

  return {
    leave(go) {
      if (!options.unsaved()) {
        void go();
        return;
      }
      if (!waiting) patience = setTimeout(() => failed("slow"), LONGEST_WAIT_MS);
      waiting = go;
      options.save();
    },
    saved() {
      if (!waiting) return;
      if (options.unsaved()) {
        options.save();
        return;
      }
      const go = waiting;
      stay();
      void go();
    },
    failed,
    stay,
    async leaveAnyway() {
      const go = waiting;
      stay();
      if (!go) return;
      givenUp = true;
      givenUp = await go();
    },
    get givenUp() {
      return givenUp;
    },
  };
}
