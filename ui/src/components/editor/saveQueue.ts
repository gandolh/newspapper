import { ApiError } from "../../lib/api";

const FIRST_RETRY_MS = 5_000;
const LONGEST_RETRY_MS = 60_000;

export interface SaveBody {
  markup: string;
  theme: string;
}

export interface StoredPost extends SaveBody {
  id: number;
  version: string;
}

export interface SaveQueueOptions {
  read(): SaveBody;
  create(body: SaveBody, key: string): Promise<{ id: number; version: string }>;
  update(id: number, body: SaveBody, basedOn: string | undefined): Promise<{ version: string }>;
  onStart(): void;
  onSaved(body: SaveBody, id: number, created: boolean): void;
  onChangedElsewhere(post: StoredPost): void;
  onError(error: unknown): void;
}

export interface SaveQueue {
  save(): Promise<void>;
  retryNow(): void;
  cancelRetry(): void;
  close(): void;
  open(post: { id: number; version: string }): void;
  keepMine(): Promise<void>;
  askAgain(): void;
  readonly saving: boolean;
  readonly asking: boolean;
}

function differ(a: SaveBody, b: SaveBody): boolean {
  return a.markup !== b.markup || a.theme !== b.theme;
}

function refusesTheText(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 400 || error.status === 404);
}

function wasNotAnswered(error: unknown): boolean {
  return !(error instanceof ApiError) || error.status >= 500;
}

function newerPost(error: unknown): StoredPost | null {
  if (!(error instanceof ApiError) || error.status !== 409) return null;
  return (error.payload as { post?: StoredPost } | undefined)?.post ?? null;
}

function isTextOf(sent: SaveBody, post: StoredPost): boolean {
  const serverChoseTheTheme = sent.theme.trim() === "";
  return sent.markup === post.markup && (serverChoseTheTheme || sent.theme === post.theme);
}

export function createSaveQueue(options: SaveQueueOptions, initialId: number | null = null): SaveQueue {
  let key: string | null = null;
  let id = initialId;
  let version: string | undefined;
  let isNew = initialId === null;
  let unheard: SaveBody[] = [];
  let asking = false;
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

  function startFrom(post: { id: number; version: string }): void {
    ({ id, version } = post);
    unheard = [];
  }

  async function send(body: SaveBody): Promise<number> {
    if (id === null) {
      key ??= crypto.randomUUID();
      const created = await options.create(body, key);
      startFrom(created);
      return created.id;
    }
    const updated = await options.update(id, body, version);
    startFrom({ id, version: updated.version });
    return id;
  }

  function fail(error: unknown, body: SaveBody): void {
    if (wasNotAnswered(error) && !unheard.some((sent) => !differ(sent, body))) unheard.push(body);
    options.onError(error);
    if (!closed && !refusesTheText(error)) planRetry();
  }

  async function run(): Promise<void> {
    let body: SaveBody;
    let foundItsOwn: boolean;
    do {
      again = false;
      foundItsOwn = false;
      body = options.read();
      options.onStart();
      try {
        options.onSaved(body, await send(body), isNew);
        isNew = false;
        retryAfter = FIRST_RETRY_MS;
      } catch (error) {
        again = false;
        const newer = newerPost(error);
        if (newer === null) {
          fail(error, body);
          continue;
        }
        foundItsOwn = [...unheard, body].some((sent) => isTextOf(sent, newer));
        startFrom(newer);
        if (foundItsOwn) continue;
        asking = true;
        options.onChangedElsewhere(newer);
      }
    } while ((foundItsOwn && !closed) || (again && differ(body, options.read())));
  }

  function save(): Promise<void> {
    unplan();
    if (asking) return Promise.resolve();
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
    open(post) {
      startFrom(post);
      isNew = false;
      asking = false;
    },
    keepMine() {
      asking = false;
      return save();
    },
    askAgain() {
      unplan();
      asking = true;
    },
    get saving() {
      return inFlight !== null;
    },
    get asking() {
      return asking;
    },
  };
}
