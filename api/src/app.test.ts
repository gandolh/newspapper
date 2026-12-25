import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach } from "vitest";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { mkdtempSync, rmSync } from "node:fs";
import { z } from "zod";
import { buildApp, type BuildAppOptions } from "./app.js";
import { loadConfig } from "./config.js";
import { buildTestApp } from "./testing/buildTestApp.js";
import { db as appDb, resetDb } from "./lib/db.js";
import { createFakeWard, signInCookie } from "./testing/ward.js";

let tmpDir: string;

beforeAll(() => {
  tmpDir = mkdtempSync(join(tmpdir(), "newspapper-test-"));
  process.env["NEWSPAPPER_DB_PATH"] = join(tmpDir, "test.db");
});

afterAll(() => {
  resetDb();
  delete process.env["NEWSPAPPER_DB_PATH"];
  rmSync(tmpDir, { recursive: true, force: true });
});

describe("the global error handler", () => {
  let app: Awaited<ReturnType<typeof buildTestApp>>;

  beforeEach(async () => {
    app = await buildTestApp();
    app.get("/__test/boom", async () => {
      throw new Error("secret internal detail: /srv/newspapper/data/newspapper.db");
    });
    app.get("/__test/bad-request", async () => {
      throw Object.assign(new Error("title is required"), { statusCode: 400 });
    });
    await app.ready();
  });

  afterEach(async () => {
    await app.close();
  });

  it("answers an unexpected throw with a generic 500 body", async () => {
    const res = await app.inject({ method: "GET", url: "/__test/boom" });
    expect(res.statusCode).toBe(500);
    expect(res.body).not.toContain("secret internal detail");
    expect(res.body).not.toContain("/srv/");
    expect(res.json()).toEqual({ error: "Internal Server Error" });
  });

  it("keeps a deliberate 4xx message", async () => {
    const res = await app.inject({ method: "GET", url: "/__test/bad-request" });
    expect(res.statusCode).toBe(400);
    expect(res.json()).toEqual({ error: "title is required" });
  });

  it("keeps a real route's 500 detail out of the body too", async () => {
    const session = (await signInCookie()).cookies;
    appDb().exec("ALTER TABLE articles RENAME TO articles_gone");
    try {
      const res = await app.inject({ method: "GET", url: "/api/articles", cookies: session });
      expect(res.statusCode).toBe(500);
      expect(res.json()).toEqual({ error: "Internal Server Error" });
      expect(res.body).not.toContain("articles");
    } finally {
      appDb().exec("ALTER TABLE articles_gone RENAME TO articles");
    }
  });

  it("answers Fastify's own 400 for a body that is not JSON in the same body", async () => {
    const session = (await signInCookie()).cookies;
    const res = await app.inject({
      method: "POST",
      url: "/api/articles",
      cookies: session,
      headers: { "content-type": "application/json" },
      payload: "{",
    });
    expect(res.statusCode).toBe(400);
    expect(res.json()).toEqual({ error: "Body is not valid JSON but content-type is set to 'application/json'" });
  });
});

describe("a reply its response schema refuses", () => {
  it("is a 500 with no detail", async () => {
    const app = await buildTestApp();
    await app.ready();
    try {
      const session = (await signInCookie()).cookies;
      const created = await app.inject({
        method: "POST",
        url: "/api/posts",
        cookies: session,
        payload: { markup: "<head><title>Fine</title></head>" },
      });
      const { id } = created.json<{ id: number }>();
      appDb().prepare("UPDATE posts SET title = x'6869' WHERE id = ?").run(id);
      const res = await app.inject({ method: "GET", url: `/api/posts/${id}`, cookies: session });
      expect(res.statusCode).toBe(500);
      expect(res.json()).toEqual({ error: "Internal Server Error" });
      expect(res.body).not.toContain("title");
    } finally {
      await app.close();
    }
  });
});

describe("the log", () => {
  interface Line {
    msg: string;
    req?: Record<string, unknown>;
  }

  let app: Awaited<ReturnType<typeof buildApp>>;
  let cookies: Record<string, string>;
  let lines: string[] = [];

  const logged = (msg: string): Line[] =>
    lines.map((line) => JSON.parse(line) as Line).filter((line) => line.msg === msg);
  const loggedUrls = () => logged("incoming request").map((line) => line.req?.["url"]);

  async function start(level = "info", options: BuildAppOptions = {}) {
    app = await buildApp(loadConfig({}), {
      wardClient: null,
      ...options,
      server: { logger: { level, stream: { write: (line: string) => void lines.push(line) } } },
    });
    cookies = (await signInCookie()).cookies;
  }

  afterEach(async () => {
    await app.close();
    lines = [];
  });

  it("has a search's method, path, caller, status and time, and nothing of what was typed", async () => {
    await start();
    const payload = { title: "Wombat letters" };
    expect((await app.inject({ method: "POST", url: "/api/articles", cookies, payload })).statusCode).toBe(201);
    const origin = await app.listen({ host: "127.0.0.1", port: 0 });
    lines = [];

    const cookie = Object.entries(cookies)
      .map(([name, value]) => `${name}=${value}`)
      .join("; ");
    const res = await fetch(`${origin}/api/articles?search=wombat%20letters`, {
      headers: { cookie, "accept-version": "1.x" },
    });

    expect(await res.json()).toMatchObject([{ title: "Wombat letters" }]);
    expect(logged("incoming request")).toMatchObject([{ time: expect.any(Number) as number }]);
    expect(logged("incoming request")[0]?.req).toEqual({
      method: "GET",
      url: "/api/articles",
      version: "1.x",
      host: new URL(origin).host,
      remoteAddress: "127.0.0.1",
      remotePort: expect.any(Number) as number,
    });
    await expect
      .poll(() => logged("request completed"))
      .toMatchObject([{ res: { statusCode: 200 }, responseTime: expect.any(Number) as number }]);
    expect(lines.join("")).not.toMatch(/wombat|letters|\?/i);
  });

  const searches = [
    { path: "/api/articles", query: "search=wombat", table: "articles" },
    { path: "/api/posts", query: "keyword=wombat&search=wombat", table: "posts" },
    { path: "/api/reader/items", query: "q=wombat", table: "feed_items" },
  ];

  it.each(searches)("has nothing typed from $path, answered or refused", async ({ path, query }) => {
    await start();
    const url = `${path}?${query}`;
    const answers = [
      await app.inject({ method: "GET", url, cookies }),
      await app.inject({ method: "GET", url: `${url}&limit=wombat`, cookies }),
      await app.inject({ method: "GET", url }),
    ];
    expect(answers.map((res) => res.statusCode)).toEqual([200, 400, 401]);
    expect(loggedUrls()).toEqual([path, path, path]);
    expect(lines.join("")).not.toMatch(/wombat|\?/);
  });

  it.each(searches)("says why $path ended in a 500, without the words searched for", async ({ path, query, table }) => {
    await start();
    appDb().exec(`ALTER TABLE ${table} RENAME TO ${table}_gone`);
    try {
      const res = await app.inject({ method: "GET", url: `${path}?${query}`, cookies });
      expect(res.statusCode).toBe(500);
    } finally {
      appDb().exec(`ALTER TABLE ${table}_gone RENAME TO ${table}`);
    }
    expect(logged(`no such table: ${table}`)).toMatchObject([{ level: 50, err: { type: "SqliteError" } }]);
    expect(loggedUrls()).toEqual([path]);
    expect(lines.join("")).not.toMatch(/wombat|\?/);
  });

  it("has nothing typed from an address with no route, a body that isn't JSON or the way back from Ward", async () => {
    await start("info", { wardClient: (await createFakeWard()).client });
    const answers = [
      await app.inject({ method: "GET", url: "/api/nowhere?q=wombat", cookies }),
      await app.inject({
        method: "POST",
        url: "/api/articles?q=wombat",
        cookies,
        headers: { "content-type": "application/json" },
        payload: "wombat",
      }),
      await app.inject({ method: "GET", url: "/api/auth/ward/callback?code=wombat&state=wombat" }),
    ];
    expect(answers.map((res) => res.statusCode)).toEqual([404, 400, 303]);
    expect(loggedUrls()).toEqual(["/api/nowhere", "/api/articles", "/api/auth/ward/callback"]);
    expect(lines.join("")).not.toMatch(/wombat|\?/);
  });

  it("names the path alone when a write from another origin is refused", async () => {
    await start();
    const res = await app.inject({
      method: "POST",
      url: "/api/posts?title=wombat",
      cookies,
      headers: { origin: "https://example.org" },
    });
    expect(res.statusCode).toBe(403);
    expect(logged("refused a write from another origin")).toMatchObject([{ method: "POST", url: "/api/posts" }]);
    expect(lines.join("")).not.toMatch(/wombat|\?/);
  });

  it("names the route of a reply that fails its schema, and neither the address nor the reply's own text", async () => {
    await start();
    app.get("/__test/wrong/:name", { schema: { response: { 200: z.object({ count: z.number() }) } } }, async () => ({
      count: "wombat in the reply",
    }));
    const res = await app.inject({ method: "GET", url: "/__test/wrong/one?q=wombat" });
    expect(res.statusCode).toBe(500);
    expect(logged("GET /__test/wrong/:name: the reply doesn't match its schema")).toMatchObject([
      { issues: [{ path: ["count"], expected: "number" }] },
    ]);
    expect(lines.join("")).not.toMatch(/wombat|\?/);
  });

  it("keeps the level it is given", async () => {
    await start("warn");
    expect((await app.inject({ method: "GET", url: "/api/articles", cookies })).statusCode).toBe(200);
    expect(lines).toEqual([]);
    await app.inject({ method: "POST", url: "/api/posts", cookies, headers: { origin: "https://example.org" } });
    expect(logged("refused a write from another origin")).toHaveLength(1);
  });
});
