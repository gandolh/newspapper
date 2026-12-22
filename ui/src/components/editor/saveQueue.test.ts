import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../../lib/api";
import { createSaveQueue, type SaveBody } from "./saveQueue";

function fakeServer() {
  const db = new Map<number, SaveBody>();
  let nextId = 1;
  const pending: Array<{ kind: "POST" | "PUT"; body: SaveBody; resolve: () => void }> = [];
  return {
    db,
    pending,
    posts: () => pending.filter((p) => p.kind === "POST").length,
    create(body: SaveBody) {
      return new Promise<{ id: number }>((resolve) => {
        pending.push({
          kind: "POST",
          body,
          resolve: () => {
            const id = nextId++;
            db.set(id, body);
            resolve({ id });
          },
        });
      });
    },
    update(id: number, body: SaveBody) {
      return new Promise<void>((resolve) => {
        pending.push({
          kind: "PUT",
          body,
          resolve: () => {
            db.set(id, body);
            resolve();
          },
        });
      });
    },
  };
}

const flush = () => new Promise((r) => setTimeout(r, 0));

function harness(initialId: number | null) {
  const server = fakeServer();
  let current: SaveBody = { markup: "v1", theme: "t" };
  const shown: SaveBody[] = [];
  const queue = createSaveQueue(
    {
      read: () => current,
      create: (b) => server.create(b),
      update: (id, b) => server.update(id, b),
      onStart: () => undefined,
      onSaved: (body) => shown.push(body),
      onError: (e) => {
        throw e;
      },
    },
    initialId,
  );
  return { server, queue, shown, edit: (markup: string, theme = "t") => (current = { markup, theme }) };
}

describe("createSaveQueue", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("saves a post that exists where the browser can make no key", async () => {
    vi.stubGlobal("crypto", {});
    const { server, queue } = harness(5);
    const saved = queue.save();
    await flush();
    server.pending[0]!.resolve();
    await saved;
    expect(server.db.get(5)?.markup).toBe("v1");
  });

  it("two rapid saves on a new post make exactly one POST, then a PUT", async () => {
    const { server, queue, edit } = harness(null);
    const first = queue.save();
    edit("v2");
    const second = queue.save();
    await flush();
    expect(server.posts()).toBe(1);
    expect(server.pending).toHaveLength(1);
    server.pending[0]!.resolve();
    await flush();
    expect(server.pending.map((p) => p.kind)).toEqual(["POST", "PUT"]);
    server.pending[1]!.resolve();
    await Promise.all([first, second]);
    expect(server.posts()).toBe(1);
    expect([...server.db.values()]).toEqual([{ markup: "v2", theme: "t" }]);
  });

  it("overlapping edits on an existing post: the DB ends on the last edit, and so does the UI", async () => {
    const { server, queue, shown, edit } = harness(5);
    const a = queue.save();
    edit("v2");
    void queue.save();
    edit("v3");
    const c = queue.save();
    await flush();
    expect(server.pending).toHaveLength(1);
    server.pending[0]!.resolve();
    await flush();
    expect(server.pending).toHaveLength(2);
    expect(server.pending[1]!.body.markup).toBe("v3");
    server.pending[1]!.resolve();
    await Promise.all([a, c]);
    expect(server.db.get(5)?.markup).toBe("v3");
    expect(shown.map((b) => b.markup)).toEqual(["v1", "v3"]);
  });

  it("a second save of the same text sends nothing more, and a new theme does", async () => {
    const { server, queue, edit } = harness(5);
    const saved = queue.save();
    void queue.save();
    await flush();
    server.pending[0]!.resolve();
    await saved;
    expect(server.pending).toHaveLength(1);

    edit("v2");
    const second = queue.save();
    edit("v2", "u");
    void queue.save();
    await flush();
    server.pending[1]!.resolve();
    await flush();
    server.pending[2]!.resolve();
    await second;
    expect(server.db.get(5)).toEqual({ markup: "v2", theme: "u" });
  });

  it("a new post keeps one key until a save is answered, and another post has another key", async () => {
    const keys: string[][] = [[], []];
    const queues = keys.map((sent) =>
      createSaveQueue({
        read: () => ({ markup: "x", theme: "t" }),
        create: async (_body, key) => {
          sent.push(key);
          if (sent.length < 3) throw new Error("the answer is lost");
          return { id: 1 };
        },
        update: async () => undefined,
        onStart: () => undefined,
        onSaved: () => undefined,
        onError: () => undefined,
      }),
    );
    for (const queue of queues) for (let i = 0; i < 4; i++) await queue.save();
    const [a, b] = keys as [string[], string[]];
    expect(a).toEqual([a[0], a[0], a[0]]);
    expect(b).toEqual([b[0], b[0], b[0]]);
    expect(a[0]).not.toBe(b[0]);
  });

  it("a failed save ends the run and the next save tries again", async () => {
    let calls = 0;
    const errors: unknown[] = [];
    const queue = createSaveQueue(
      {
        read: () => ({ markup: "x", theme: "t" }),
        create: async () => ({ id: 1 }),
        update: async () => {
          calls += 1;
          if (calls === 1) throw new Error("boom");
        },
        onStart: () => undefined,
        onSaved: () => undefined,
        onError: (e) => errors.push(e),
      },
      1,
    );
    await queue.save();
    expect(errors).toHaveLength(1);
    expect(queue.saving).toBe(false);
    await queue.save();
    expect(calls).toBe(2);
  });
});

describe("a save that failed", () => {
  beforeEach(() => vi.useFakeTimers({ now: 0 }));
  afterEach(() => vi.useRealTimers());

  function failing(...failures: unknown[]) {
    const sentAt: number[] = [];
    const queue = createSaveQueue(
      {
        read: () => ({ markup: "x", theme: "t" }),
        create: async () => ({ id: 1 }),
        update: async () => {
          sentAt.push(Date.now() / 1000);
          const failure = failures.length > 1 ? failures.shift() : failures[0];
          if (failure) throw failure;
        },
        onStart: () => undefined,
        onSaved: () => undefined,
        onError: () => undefined,
      },
      1,
    );
    return { queue, sentAt };
  }

  const wait = (seconds: number) => vi.advanceTimersByTimeAsync(seconds * 1000);
  const offline = new TypeError("Failed to fetch");

  it("is tried again after 5 seconds, then after twice as long each time, up to a minute", async () => {
    const { queue, sentAt } = failing(offline);
    await queue.save();
    await wait(200);
    expect(sentAt).toEqual([0, 5, 15, 35, 75, 135, 195]);
  });

  it.each([400, 404])("is not tried again when the server refuses the text with %i", async (status) => {
    const { queue, sentAt } = failing(new ApiError(status, "no"));
    await queue.save();
    await wait(600);
    expect(sentAt).toEqual([0]);
  });

  it.each([401, 500])("is tried again after a %i", async (status) => {
    const { queue, sentAt } = failing(new ApiError(status, "no"), null);
    await queue.save();
    await wait(600);
    expect(sentAt).toEqual([0, 5]);
  });

  it("starts from 5 seconds again after a good save", async () => {
    const { queue, sentAt } = failing(offline, offline, null, offline, null);
    await queue.save();
    await wait(20);
    await queue.save();
    await wait(600);
    expect(sentAt).toEqual([0, 5, 15, 20, 25]);
  });

  it("is not tried again once the plan is cancelled, and the next plan starts from 5 seconds", async () => {
    const { queue, sentAt } = failing(offline, offline, offline, null);
    await queue.save();
    await wait(7);
    queue.cancelRetry();
    await wait(600);
    expect(sentAt).toEqual([0, 5]);
    await queue.save();
    await wait(600);
    expect(sentAt).toEqual([0, 5, 607, 612]);
  });

  it("is sent at once on retryNow, which sends nothing when no retry is planned", async () => {
    const { queue, sentAt } = failing(offline, null);
    queue.retryNow();
    await queue.save();
    await wait(2);
    queue.retryNow();
    await wait(600);
    queue.retryNow();
    await wait(0);
    expect(sentAt).toEqual([0, 2]);
  });

  it("is not tried again after the queue is closed, even one that was on its way", async () => {
    const { queue, sentAt } = failing(offline);
    const saved = queue.save();
    queue.close();
    await saved;
    await wait(600);
    expect(sentAt).toEqual([0]);
  });
});
