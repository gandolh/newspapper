import { afterEach, describe, expect, it, vi } from "vitest";

const assign = vi.fn();

async function load(base = "/", path = "posts") {
  vi.stubEnv("BASE_URL", base);
  vi.stubGlobal("window", {
    location: { pathname: `${base}${path}`, search: "?q=1", assign },
  });
  vi.resetModules();
  return import("./api");
}

function respond(status: number, body?: unknown) {
  const fetch = vi.fn(async (_url: string, _init?: RequestInit) =>
    body === undefined
      ? new Response(null, { status })
      : new Response(JSON.stringify(body), {
          status,
          headers: { "content-type": "application/json" },
        }),
  );
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

afterEach(() => {
  assign.mockReset();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe("api()", () => {
  it("a 401 sends the browser to the login page with the current page as next, and throws ApiError(401)", async () => {
    const { api, ApiError } = await load();
    respond(401, { error: "unauthorized" });
    const err = await api("/api/posts").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as InstanceType<typeof ApiError>).status).toBe(401);
    expect(assign).toHaveBeenCalledWith(`/login?next=${encodeURIComponent("/posts?q=1")}`);
  });

  it("carries the session check's reason to the login page, and drops one that is not a code", async () => {
    const { api } = await load();
    respond(401, { error: "unauthorized", reason: "ward_session_ended" });
    await api("/api/posts").catch(() => undefined);
    expect(assign).toHaveBeenLastCalledWith(
      `/login?next=${encodeURIComponent("/posts?q=1")}&reason=ward_session_ended`,
    );

    respond(401, { error: "unauthorized", reason: "<script>" });
    await api("/api/posts").catch(() => undefined);
    expect(assign).toHaveBeenLastCalledWith(`/login?next=${encodeURIComponent("/posts?q=1")}`);
  });

  it("a 401 on the login page itself does not redirect again", async () => {
    const { api } = await load("/", "login");
    respond(401, { error: "unauthorized" });
    await api("/api/anything").catch(() => undefined);
    expect(assign).not.toHaveBeenCalled();
  });

  it("skipAuthRedirect suppresses the redirect but still throws", async () => {
    const { api } = await load();
    respond(401, { error: "unauthorized" });
    await expect(api("/api/posts", { skipAuthRedirect: true })).rejects.toThrow("unauthorized");
    expect(assign).not.toHaveBeenCalled();
  });

  it("a non-ok body's error becomes the message, and other statuses do not redirect", async () => {
    const { api } = await load();
    respond(409, { error: "Post has not been rendered yet" });
    await expect(api("/api/posts/1/publish", { method: "POST" })).rejects.toThrow("Post has not been rendered yet");
    expect(assign).not.toHaveBeenCalled();
  });

  it("a 204 resolves to undefined, and json bodies are sent as JSON", async () => {
    const { api } = await load();
    const fetch = respond(204);
    await expect(api("/api/posts/1", { method: "DELETE", json: { a: 1 } })).resolves.toBeUndefined();
    const init = fetch.mock.calls[0]![1]!;
    expect(new Headers(init.headers).get("content-type")).toBe("application/json");
    expect(init.body).toBe('{"a":1}');
  });
});

describe("under /newspapper/", () => {
  it("app requests carry the base", async () => {
    const { api } = await load("/newspapper/");
    const fetch = respond(200, []);
    await api("/api/posts");
    expect(fetch.mock.calls[0]![0]).toBe("/newspapper/api/posts");
  });

  it("the login URL carries the base, and next stays an origin path", async () => {
    const { loginUrl } = await load("/newspapper/");
    expect(loginUrl()).toBe("/newspapper/login");
    expect(loginUrl("/newspapper/posts?q=1")).toBe(
      `/newspapper/login?next=${encodeURIComponent("/newspapper/posts?q=1")}`,
    );
  });
});

describe("sse()", () => {
  function stream(chunks: string[], end: "close" | Error = "close") {
    const encoder = new TextEncoder();
    const queue = [...chunks];
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        const next = queue.shift();
        if (next !== undefined) controller.enqueue(encoder.encode(next));
        else if (end === "close") controller.close();
        else controller.error(end);
      },
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(body, { status: 200 })),
    );
  }

  async function run() {
    const { sse } = await load();
    const seen: string[] = [];
    const outcome = await sse("/api/x", {}, { onEvent: (event) => seen.push(event) }).then(
      () => "resolved",
      (err: unknown) => (err as Error).message,
    );
    return { outcome, seen };
  }

  const progress = 'event: progress\ndata: {"done":1,"total":2}\n\n';
  const early = "The connection ended too early. Try again.";

  it("resolves on a done event", async () => {
    stream([progress, "event: done\ndata: {}\n\n"]);
    expect(await run()).toEqual({ outcome: "resolved", seen: ["progress", "done"] });
  });

  it("rejects with an error event's sentence, without the braces around it", async () => {
    stream([progress, 'event: error\ndata: {"message":"The slides couldn\'t be made."}\n\n']);
    expect((await run()).outcome).toBe("The slides couldn't be made.");
  });

  it("rejects a stream that stops after the first slide", async () => {
    stream([progress]);
    expect((await run()).outcome).toBe(early);
  });

  it("does not take a done event cut off halfway for a success", async () => {
    stream([progress, 'event: done\ndata: {"files":["/out']);
    expect(await run()).toEqual({ outcome: early, seen: ["progress"] });
  });

  it("rejects with the same sentence when the connection breaks", async () => {
    stream([progress], new TypeError("network error"));
    expect((await run()).outcome).toBe(early);
  });

  it("ends quietly when the page aborts it", async () => {
    stream([progress], new DOMException("The operation was aborted.", "AbortError"));
    expect((await run()).outcome).toBe("resolved");
  });
});
