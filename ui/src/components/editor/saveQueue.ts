import { ApiError } from "../../lib/api";

const FIRST_RETRY_MS = 5_000;
const LONGEST_RETRY_MS = 60_000;

export interface SaveBody {
  markup: string;
  theme: string;
}

export interface SaveQueueOptions {
  read(): SaveBody;
  create(body: SaveBody, key: string): Promise<{ id: number }>;
  update(id: number, body: SaveBody): Promise<unknown>;
  onStart(): void;
  onSaved(body: SaveBody, id: number, created: boolean): void;
  onError(error: unknown): void;
}

export interface SaveQueue {
  save(): Promise<void>;
  retryNow(): void;
  cancelRetry(): void;
  close(): void;
  setId(id: number | null): void;
  readonly saving: boolean;
}

function differ(a: SaveBody, b: SaveBody): boolean {
  return a.markup !== b.markup || a.theme !== b.theme;
}

function refusesTheText(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 400 || error.status === 404);
}

export function createSaveQueue(options: SaveQueueOptions, initialId: number | null = null): SaveQueue {
  let key: string | null = null;
  let id = initialId;
  let inFlight: Promise<void> | null = null;
  let again = false;
  let retry: ReturnType<typeof setTimeout> | null = null;
  let retryAfter = FIRST_RETRY_MS;
  let closed = false;

  function unplan(): void {
    if (retry !== null) clearTimeout(retry);
    retry = null;
  }

  function cancelRetry(): void {
    unplan();
    retryAfter = FIRST_RETRY_MS;
  }

  function planRetry(): void {
    retry = setTimeout(() => void save(), retryAfter);
    retryAfter = Math.min(retryAfter * 2, LONGEST_RETRY_MS);
  }

  async function run(): Promise<void> {
    let body: SaveBody;
    do {
      again = false;
      body = options.read();
      options.onStart();
      try {
        if (id === null) {
          key ??= crypto.randomUUID();
          const created = await options.create(body, key);
          id = created.id;
          options.onSaved(body, id, true);
        } else {
          await options.update(id, body);
          options.onSaved(body, id, false);
        }
        retryAfter = FIRST_RETRY_MS;
      } catch (error) {
        again = false;
        options.onError(error);
        if (!closed && !refusesTheText(error)) planRetry();
      }
    } while (again && differ(body, options.read()));
  }

  function save(): Promise<void> {
    unplan();
    if (inFlight) {
      again = true;
      return inFlight;
    }
    inFlight = run().finally(() => {
      inFlight = null;
    });
    return inFlight;
  }

  return {
    save,
    retryNow() {
      if (retry !== null) void save();
    },
    cancelRetry,
    close() {
      closed = true;
      unplan();
    },
    setId(next) {
      id = next;
    },
    get saving() {
      return inFlight !== null;
    },
  };
}
