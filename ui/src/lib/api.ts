import { stripBase, withBase } from "./base";

export class ApiError extends Error {
  readonly status: number;
  readonly payload: unknown;

  constructor(status: number, message: string, payload?: unknown) {
    super(message);
    this.status = status;
    this.payload = payload;
    this.name = "ApiError";
  }
}

export function loginUrl(next?: string, reason?: string): string {
  const params = new URLSearchParams();
  if (next) params.set("next", next);
  if (reason) params.set("reason", reason);
  const query = params.toString();
  return `${withBase("/login")}${query ? `?${query}` : ""}`;
}

function redirectToLogin(reason?: string): void {
  if (typeof window === "undefined") return;
  if (stripBase(window.location.pathname) === "/login") return;
  const next = window.location.pathname + window.location.search;
  window.location.assign(loginUrl(next, reason));
}

function reasonOf(payload: { reason?: unknown }): string | undefined {
  return typeof payload.reason === "string" && /^[a-z_]{1,40}$/.test(payload.reason) ? payload.reason : undefined;
}

export async function api<T = unknown>(
  path: string,
  opts?: RequestInit & { json?: unknown; skipAuthRedirect?: boolean },
): Promise<T> {
  const { json, skipAuthRedirect, ...rest } = opts ?? {};

  const headers = new Headers(rest.headers);
  let body: BodyInit | undefined = rest.body as BodyInit | undefined;

  if (json !== undefined) {
    headers.set("Content-Type", "application/json");
    body = JSON.stringify(json);
  }

  const url = withBase(path);
  const res = await fetch(url, { ...rest, headers, body });

  if (!res.ok) {
    let message = `HTTP ${res.status}`;
    let reason: string | undefined;
    let payload: { error?: string; reason?: unknown } | undefined;
    try {
      payload = (await res.json()) as { error?: string; reason?: unknown };
      if (payload.error) message = payload.error;
      reason = reasonOf(payload);
    } catch {
      // ignore parse failure
    }
    if (res.status === 401 && !skipAuthRedirect) redirectToLogin(reason);
    throw new ApiError(res.status, message, payload);
  }

  if (res.status === 204) return undefined as T;

  return res.json() as Promise<T>;
}

export interface SseHandlers {
  onEvent: (event: string, data: unknown) => void;
  signal?: AbortSignal;
}

export async function sse(path: string, body: unknown, handlers: SseHandlers): Promise<void> {
  const url = withBase(path);

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
    body: JSON.stringify(body),
    signal: handlers.signal,
  });

  if (!res.ok) {
    let message = `HTTP ${res.status}`;
    let reason: string | undefined;
    try {
      const payload = (await res.json()) as { error?: string; reason?: unknown };
      if (payload.error) message = payload.error;
      reason = reasonOf(payload);
    } catch {
      // ignore
    }
    if (res.status === 401) redirectToLogin(reason);
    throw new ApiError(res.status, message);
  }

  if (!res.body) throw new ApiError(0, "No response body");

  const reader = res.body.getReader();
  const endedEarly = () => new ApiError(0, "The connection ended too early. Try again.");
  const decoder = new TextDecoder();

  let buffer = "";

  return new Promise<void>((resolve, reject) => {
    function parseAndDispatch(block: string) {
      let eventType = "message";
      let dataLine = "";

      for (const line of block.split("\n")) {
        if (line.startsWith("event:")) {
          eventType = line.slice(6).trim();
        } else if (line.startsWith("data:")) {
          dataLine = line.slice(5).trim();
        }
      }

      if (!dataLine) return;

      let parsed: unknown = dataLine;
      try {
        parsed = JSON.parse(dataLine);
      } catch {
        // raw string data
      }

      if (eventType === "done") {
        handlers.onEvent(eventType, parsed);
        resolve();
        return;
      }

      if (eventType === "error") {
        handlers.onEvent(eventType, parsed);
        const message = (parsed as { message?: unknown } | null)?.message;
        reject(new ApiError(0, typeof message === "string" ? message : String(parsed)));
        return;
      }

      handlers.onEvent(eventType, parsed);
    }

    function pump(): void {
      reader
        .read()
        .then(({ done, value }) => {
          if (done) {
            if (handlers.signal?.aborted) resolve();
            else reject(endedEarly());
            return;
          }

          buffer += decoder.decode(value, { stream: true });

          const blocks = buffer.split(/\n\n/);
          buffer = blocks.pop() ?? "";

          for (const block of blocks) {
            if (block.trim()) parseAndDispatch(block.trim());
          }

          pump();
        })
        .catch((err: unknown) => {
          if (err instanceof Error && err.name === "AbortError") {
            resolve();
          } else {
            reject(endedEarly());
          }
        });
    }

    pump();
  });
}
