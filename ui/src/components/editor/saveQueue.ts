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
  setId(id: number | null): void;
  readonly saving: boolean;
}

export function createSaveQueue(options: SaveQueueOptions, initialId: number | null = null): SaveQueue {
  let key: string | null = null;
  let id = initialId;
  let inFlight: Promise<void> | null = null;
  let again = false;

  async function run(): Promise<void> {
    do {
      again = false;
      const body = options.read();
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
      } catch (error) {
        again = false;
        options.onError(error);
      }
    } while (again);
  }

  return {
    save() {
      if (inFlight) {
        again = true;
        return inFlight;
      }
      inFlight = run().finally(() => {
        inFlight = null;
      });
      return inFlight;
    },
    setId(next) {
      id = next;
    },
    get saving() {
      return inFlight !== null;
    },
  };
}
