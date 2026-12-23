import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Parser from "rss-parser";
import { getDb, type DB } from "../storage/db.js";
import { addSource, getSource, saveSources, updateSource } from "../storage/sources.js";
import {
  getFeedItem,
  insertFeedItems,
  listFeedItems,
  markFeedItemsRead,
  recordListedItems,
} from "../storage/feed-items.js";
import { isRefreshing, refreshSources, type RefreshProgressEvent } from "./refresh.js";

const fixture = (name: string) => readFileSync(new URL(`../scrape/fixtures/${name}`, import.meta.url), "utf8");

const lookup = async () => ["93.184.216.34"];

type Route = (headers: Record<string, string>) => Response | Promise<Response>;

let routes: Record<string, Route>;
let calls: Array<{ url: string; headers: Record<string, string> }>;

const fetchSpy = vi.fn(async (input: Parameters<typeof fetch>[0], init?: RequestInit) => {
  const url = String(input);
  const headers = (init?.headers ?? {}) as Record<string, string>;
  calls.push({ url, headers });
  const route = routes[url];
  if (!route) throw new Error(`unexpected fetch ${url}`);
  return route(headers);
});
const deps = { fetch: fetchSpy as unknown as typeof fetch, lookup };

const RSS = "https://feeds.example/rss2";
const ATOM = "https://feeds.example/atom";
const DOWN = "https://down.example/rss";
const OFF = "https://feeds.example/off";

let clock = new Date("2026-10-05T12:00:00.000Z");
const now = () => clock;

let tmp: string;
let db: DB;

beforeEach(() => {
  tmp = mkdtempSync(join(tmpdir(), "np-reader-"));
  db = getDb(join(tmp, "test.db"));
  saveSources(
    [
      { id: "rss", name: "RSS 2.0", rss: RSS, enabled: true },
      { id: "atom", name: "Atom", rss: ATOM, enabled: true },
      { id: "down", name: "Down", rss: DOWN, enabled: true },
      { id: "off", name: "Off", rss: OFF, enabled: false },
    ],
    db,
  );
  clock = new Date("2026-10-05T12:00:00.000Z");
  calls = [];
  fetchSpy.mockClear();
  routes = {
    [RSS]: () => new Response(fixture("rss2.xml")),
    [ATOM]: () => new Response(fixture("atom.xml")),
    [DOWN]: () => {
      throw new Error("connect ECONNREFUSED");
    },
    [OFF]: () => new Response(fixture("rss2.xml")),
  };
});

afterEach(() => {
  vi.restoreAllMocks();
  db.close();
  rmSync(tmp, { recursive: true, force: true });
});

function itemByUrl(url: string) {
  const row = db.prepare("SELECT id FROM feed_items WHERE url = ?").get(url) as { id: number } | undefined;
  return row ? getFeedItem(db, row.id) : undefined;
}

describe("refreshSources", () => {
  it("stores RSS 2.0 and Atom items, and a second refresh inserts 0", async () => {
    const first = await refreshSources(db, { deps, now });
    expect(first.newCount).toBe(6);
    expect(listFeedItems(db).items).toHaveLength(6);
    expect(itemByUrl("https://news.example/encoded")?.contentHtml).toContain("<em>full</em>");
    expect(itemByUrl("https://atom.example/content")?.author).toBe("Maria Ionescu");

    clock = new Date("2026-10-05T12:30:00.000Z");
    const second = await refreshSources(db, { deps, now });
    expect(second.newCount).toBe(0);
    expect(listFeedItems(db).items).toHaveLength(6);
  });

  it("keeps undated items, and sorts a future-dated item at its fetch time", async () => {
    await refreshSources(db, { deps, now });
    const undated = itemByUrl("https://news.example/undated")!;
    expect(undated.publishedAt).toBeNull();
    expect(undated.sortAt).toBe("2026-10-05T12:00:00.000Z");

    const future = itemByUrl("https://news.example/future")!;
    expect(future.publishedAt).toBe("2100-01-01T00:00:00.000Z");
    expect(future.sortAt).toBe("2026-10-05T12:00:00.000Z");
    expect(future.fetchedAt).toBe("2026-10-05T12:00:00.000Z");

    clock = new Date("2026-10-05T13:00:00.000Z");
    routes[ATOM] = () =>
      new Response(
        fixture("atom.xml").replace(
          "</feed>",
          `<entry><title>Later</title><id>urn:later</id><link href="https://atom.example/later"/>
           <updated>2026-10-05T12:45:00Z</updated></entry></feed>`,
        ),
      );
    await refreshSources(db, { deps, now });
    expect(listFeedItems(db).items[0]!.url).toBe("https://atom.example/later");
  });

  it("a 304 parses nothing and updates last_fetched_at", async () => {
    routes[RSS] = (headers) =>
      headers["If-None-Match"] === '"v1"'
        ? new Response(null, { status: 304 })
        : new Response(fixture("rss2.xml"), {
            headers: { etag: '"v1"', "last-modified": "Mon, 05 Oct 2026 11:00:00 GMT" },
          });
    await refreshSources(db, { deps, now });
    expect(getSource("rss", db)?.lastFetchedAt).toBe("2026-10-05T12:00:00.000Z");

    const parse = vi.spyOn(Parser.prototype, "parseString");
    calls = [];
    clock = new Date("2026-10-05T12:30:00.000Z");
    const events: RefreshProgressEvent[] = [];
    const result = await refreshSources(db, { deps, now, onProgress: (e) => events.push(e) });

    const rssCall = calls.find((c) => c.url === RSS)!;
    expect(rssCall.headers["If-None-Match"]).toBe('"v1"');
    expect(rssCall.headers["If-Modified-Since"]).toBe("Mon, 05 Oct 2026 11:00:00 GMT");
    expect(parse).toHaveBeenCalledTimes(1);
    expect(result.newCount).toBe(0);
    expect(result.errors.map((e) => e.sourceId)).toEqual(["down"]);
    expect(events).toContainEqual({ sourceId: "rss", status: "done", count: 0 });
    const rss = getSource("rss", db)!;
    expect(rss.lastFetchedAt).toBe("2026-10-05T12:30:00.000Z");
    expect(rss.lastError).toBeNull();
    expect(db.prepare(`SELECT etag, last_modified FROM sources WHERE id = 'rss'`).get()).toEqual({
      etag: '"v1"',
      last_modified: "Mon, 05 Oct 2026 11:00:00 GMT",
    });
  });

  it("one failing source sets last_error and does not stop the others", async () => {
    routes[ATOM] = () => new Response("nope", { status: 503 });
    const events: RefreshProgressEvent[] = [];
    const result = await refreshSources(db, { deps, now, onProgress: (e) => events.push(e) });

    expect([...result.errors].sort((x, y) => x.sourceId.localeCompare(y.sourceId))).toEqual([
      { sourceId: "atom", error: "Feed request failed with status 503" },
      { sourceId: "down", error: "connect ECONNREFUSED" },
    ]);
    expect(getSource("down", db)?.lastError).toBe("connect ECONNREFUSED");
    expect(getSource("down", db)?.lastFetchedAt).toBeNull();
    expect(getSource("atom", db)?.lastError).toMatch(/503/);
    expect(result.newCount).toBe(4);
    expect(getSource("rss", db)?.lastError).toBeNull();
    expect(events).toContainEqual({
      sourceId: "down",
      status: "error",
      error: "connect ECONNREFUSED",
    });

    routes[DOWN] = () => new Response(fixture("atom.xml").replaceAll("atom.example", "down.example"));
    await refreshSources(db, { deps, now });
    expect(getSource("down", db)?.lastError).toBeNull();
    expect(getSource("down", db)?.lastFetchedAt).toBe("2026-10-05T12:00:00.000Z");
  });

  it("two concurrent refresh calls perform one run", async () => {
    const late: RefreshProgressEvent[] = [];
    const first = refreshSources(db, { deps, now });
    const second = refreshSources(db, { deps, now, onProgress: (e) => late.push(e) });
    expect(second).toBe(first);
    expect(isRefreshing(db)).toBe(true);

    const [a, b] = await Promise.all([first, second]);
    expect(b).toBe(a);
    expect(calls.map((c) => c.url).sort()).toEqual([ATOM, DOWN, RSS].sort());
    expect(
      late
        .filter((e) => e.status !== "fetching")
        .map((e) => e.sourceId)
        .sort(),
    ).toEqual(["atom", "down", "rss"]);
    expect(isRefreshing(db)).toBe(false);

    await refreshSources(db, { deps, now });
    expect(calls).toHaveLength(6);
  });

  it("reports per-source progress in the Search event shape", async () => {
    const events: RefreshProgressEvent[] = [];
    await refreshSources(db, { deps, now, onProgress: (e) => events.push(e) });
    const forRss = events.filter((e) => e.sourceId === "rss");
    expect(forRss).toEqual([
      { sourceId: "rss", status: "fetching" },
      { sourceId: "rss", status: "done", count: 4 },
    ]);
  });

  it("never fetches a disabled source, and can refresh just one", async () => {
    await refreshSources(db, { deps, now });
    expect(calls.map((c) => c.url)).not.toContain(OFF);

    calls = [];
    const one = await refreshSources(db, { deps, now, sourceId: "atom" });
    expect(calls.map((c) => c.url)).toEqual([ATOM]);
    expect(one.errors).toEqual([]);

    calls = [];
    await refreshSources(db, { deps, now, sourceId: "off" });
    expect(calls).toEqual([]);
  });

  it("purges after each refresh", async () => {
    const old = Array.from({ length: 55 }, (_, i) => ({
      title: `old ${i}`,
      url: `https://feeds.example/old/${i}`,
      publishedAt: new Date(Date.parse("2026-07-01T00:00:00.000Z") + i * 60_000).toISOString(),
    }));
    insertFeedItems(db, "rss", old, "2026-07-01T00:00:00.000Z");
    recordListedItems(db, "rss", [{ url: "https://feeds.example/newer" }], "2026-07-02T00:00:00.000Z");
    const result = await refreshSources(db, { deps, now, retentionDays: 30 });
    expect(result.purged).toBe(9);
    expect(db.prepare(`SELECT COUNT(*) AS n FROM feed_items WHERE source_id = 'rss'`).get()).toEqual({ n: 50 });
  });

  it("an aborted run starts nothing and records no errors", async () => {
    const controller = new AbortController();
    controller.abort();
    const result = await refreshSources(db, { deps, now, signal: controller.signal });
    expect(calls).toEqual([]);
    expect(result).toEqual({ newCount: 0, errors: [], purged: 0 });
    expect(getSource("down", db)?.lastError).toBeNull();
  });

  it("keeps every fetch on safeFetch: a feed pointing inside the box is refused unfetched", async () => {
    saveSources([{ id: "inside", name: "Inside", rss: "http://127.0.0.1:3001/api", enabled: true }], db);
    const result = await refreshSources(db, { deps, now });
    expect(calls).toEqual([]);
    expect(result.errors[0]?.error).toMatch(/not a public/);
  });
});

describe("a refresh asked for while one runs", () => {
  const NEW = "https://feeds.example/new";
  let answerSlow: () => void;
  const asked = () => calls.map((c) => c.url);

  beforeEach(() => {
    routes[ATOM] = () =>
      new Promise<Response>((resolve) => (answerSlow = () => resolve(new Response(fixture("atom.xml")))));
    routes[NEW] = () => new Response(fixture("rss2.xml"));
  });

  const slowIsAsked = () => vi.waitFor(() => expect(asked()).toContain(ATOM));

  it("fetches a feed added meanwhile in its own turn, after the running one", async () => {
    const first = refreshSources(db, { deps, now });
    await slowIsAsked();
    addSource({ id: "new", name: "New", rss: NEW, enabled: true }, db);
    const own = refreshSources(db, { deps, now, sourceId: "new" });
    expect(own).not.toBe(first);
    expect(asked()).not.toContain(NEW);

    answerSlow();
    await first;
    expect((await own).errors).toEqual([]);
    expect(asked().filter((url) => url === NEW)).toHaveLength(1);
    expect(getSource("new", db)?.lastFetchedAt).toBe("2026-10-05T12:00:00.000Z");
    expect(isRefreshing(db)).toBe(false);
  });

  it("fetches a changed address after the run that began with the old one", async () => {
    const first = refreshSources(db, { deps, now });
    await slowIsAsked();
    updateSource("rss", { rss: NEW }, db);
    const own = refreshSources(db, { deps, now, sourceId: "rss" });
    answerSlow();
    await Promise.all([first, own]);
    expect(asked()).toContain(NEW);
  });

  it("joins the running one for a feed it already fetches", async () => {
    const first = refreshSources(db, { deps, now });
    await slowIsAsked();
    expect(refreshSources(db, { deps, now, sourceId: "atom" })).toBe(first);
    answerSlow();
    await first;
  });

  it("shares the waiting run too, so a plain refresh is not queued twice", async () => {
    const one = refreshSources(db, { deps, now, sourceId: "atom" });
    await slowIsAsked();
    const all = refreshSources(db, { deps, now });
    expect(all).not.toBe(one);
    expect(refreshSources(db, { deps, now })).toBe(all);
    expect(refreshSources(db, { deps, now, sourceId: "rss" })).toBe(all);
    expect(asked()).toEqual([ATOM]);

    routes[ATOM] = () => new Response(fixture("atom.xml"));
    answerSlow();
    await all;
    expect(asked().filter((url) => url === ATOM)).toHaveLength(2);
    expect(asked().filter((url) => url === RSS)).toHaveLength(1);
  });
});

describe("an item its feed still lists", () => {
  const BLOG = "https://blog.example/rss";
  const PAPER = "https://paper.example/rss";
  const DAY_MS = 24 * 60 * 60 * 1000;
  const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
  const dateOf = (n: number) => new Date(Date.parse("2026-01-01T00:00:00.000Z") + n * DAY_MS).toUTCString();
  const urlOf = (n: number) => `https://blog.example/posts/${n}`;

  const feed = (posts: number[], { dated = true, link = urlOf } = {}) =>
    `<?xml version="1.0"?><rss version="2.0"><channel><title>Blog</title>${posts
      .map(
        (n) =>
          `<item><title>Post ${n}</title><link>${link(n)}</link>${dated ? `<pubDate>${dateOf(n)}</pubDate>` : ""}</item>`,
      )
      .join("")}</channel></rss>`;

  const stored = (sourceId = "blog") => listFeedItems(db, { sourceId, limit: 200 }).items;
  const urls = (sourceId = "blog") => stored(sourceId).map((item) => item.url);
  const readAll = () => markFeedItemsRead(db, { upToId: Number.MAX_SAFE_INTEGER }, clock);

  const whole = () => new Response(feed(range(1, 60)));
  const half = () => new Response(feed(range(31, 60)));
  const dayOf = (day: number) => new Date(Date.parse("2026-10-05T12:00:00.000Z") + day * DAY_MS).toISOString();
  const unlistedAt = (sourceId: string, n: number) =>
    db.prepare("SELECT unlisted_at FROM feed_items WHERE source_id = ? AND url = ?").pluck().get(sourceId, urlOf(n));

  async function refreshOnDay(day: number, answer?: () => Response) {
    clock = new Date(Date.parse("2026-10-05T12:00:00.000Z") + day * DAY_MS);
    if (answer) routes[BLOG] = answer;
    return refreshSources(db, { deps, now, retentionDays: 30 });
  }

  beforeEach(() => {
    saveSources(
      [
        { id: "blog", name: "Blog", rss: BLOG, enabled: true },
        { id: "paper", name: "Paper", rss: PAPER, enabled: false },
      ],
      db,
    );
    routes = {
      [BLOG]: () => new Response(feed(range(1, 60))),
      [PAPER]: () => new Response(feed(range(1, 60))),
    };
  });

  it.each([
    ["dated", true],
    ["undated", false],
  ])("stays read and in its place for as long as the feed lists it: 60 %s entries", async (_, dated) => {
    await refreshOnDay(0, () => new Response(feed(range(1, 60), { dated })));
    readAll();
    const read = stored();
    expect(read).toHaveLength(60);

    for (const day of [1, 31, 32, 63]) {
      expect(await refreshOnDay(day)).toEqual({ newCount: 0, errors: [], purged: 0 });
      expect(stored()).toEqual(read);
    }
    expect(listFeedItems(db, { scope: "unread" }).items).toEqual([]);
  });

  it("is gone 30 days after the feed dropped it once 50 newer ones are there", async () => {
    await refreshOnDay(0, () => new Response(feed(range(1, 51))));
    await refreshOnDay(1, () => new Response(feed(range(2, 51))));
    expect((await refreshOnDay(30)).purged).toBe(0);
    expect(urls()).toContain(urlOf(1));

    expect((await refreshOnDay(32)).purged).toBe(1);
    expect(urls()).toEqual(range(2, 51).reverse().map(urlOf));
  });

  it("does not hold the others: a feed that drops its entries shrinks to its newest 50", async () => {
    await refreshOnDay(0);
    await refreshOnDay(1, () => new Response(feed(range(56, 60))));
    expect((await refreshOnDay(32)).purged).toBe(10);
    expect(urls()).toEqual(range(11, 60).reverse().map(urlOf));
  });

  it("is kept through a 304, a failed answer and an empty feed", async () => {
    await refreshOnDay(0);
    const all = stored();
    const answers = [
      () => new Response(null, { status: 304 }),
      () => new Response("down", { status: 503 }),
      () => new Response("<html>parked</html>"),
      () => new Response(feed([])),
      () => new Response(feed(range(1, 60), { link: () => "no address" })),
    ];
    for (const [i, answer] of [...answers, ...answers].entries()) {
      expect((await refreshOnDay(31 * (i + 1), answer)).purged).toBe(0);
      expect(stored()).toEqual(all);
    }
  });

  it("counts as listed again when a feed that came back with half its entries is whole", async () => {
    await refreshOnDay(0);
    await refreshOnDay(1, () => new Response(feed(range(31, 60))));
    await refreshOnDay(2, () => new Response(feed(range(1, 60))));
    expect((await refreshOnDay(33)).purged).toBe(0);
    expect(stored()).toHaveLength(60);
  });

  it("stays read when its feed answers once with half its entries, long after it was stored", async () => {
    await refreshOnDay(0, whole);
    readAll();
    const read = stored();

    expect(await refreshOnDay(40, half)).toEqual({ newCount: 0, errors: [], purged: 0 });
    for (const day of [41, 71, 100]) {
      expect(await refreshOnDay(day, whole)).toEqual({ newCount: 0, errors: [], purged: 0 });
    }
    expect(stored()).toEqual(read);
    expect(listFeedItems(db, { scope: "unread" }).items).toEqual([]);
  });

  it("goes when more than 30 days have passed since its feed dropped it, except the newest 50", async () => {
    await refreshOnDay(0, whole);
    await refreshOnDay(40, half);
    for (const day of [69, 70]) {
      expect((await refreshOnDay(day)).purged).toBe(0);
      expect(stored()).toHaveLength(60);
    }
    expect((await refreshOnDay(71)).purged).toBe(10);
    expect(urls()).toEqual(range(11, 60).reverse().map(urlOf));
    expect((await refreshOnDay(200)).purged).toBe(0);
  });

  it("counts its days from the last drop when its feed listed it again in between", async () => {
    await refreshOnDay(0, whole);
    await refreshOnDay(1, half);
    await refreshOnDay(20, whole);
    await refreshOnDay(25, half);
    for (const day of [32, 51, 54]) expect((await refreshOnDay(day)).purged).toBe(0);
    expect((await refreshOnDay(56)).purged).toBe(10);
    expect(urls()).toEqual(range(11, 60).reverse().map(urlOf));
  });

  it("keeps the day it was dropped through a 304, a failed answer and an empty feed", async () => {
    await refreshOnDay(0, whole);
    await refreshOnDay(40, half);
    const answers = [
      () => new Response(null, { status: 304 }),
      () => new Response("down", { status: 503 }),
      () => new Response(feed([])),
    ];
    for (const [i, answer] of answers.entries()) {
      await refreshOnDay(41 + i, answer);
      expect([unlistedAt("blog", 1), unlistedAt("blog", 30)]).toEqual([dayOf(40), dayOf(40)]);
      expect([unlistedAt("blog", 31), unlistedAt("blog", 60)]).toEqual([null, null]);
    }
    expect((await refreshOnDay(71)).purged).toBe(10);
  });

  it("has no day of its own while its feed lists it, whatever another feed with the same address does", async () => {
    updateSource("paper", { enabled: true }, db);
    await refreshOnDay(0, whole);
    await refreshOnDay(40, half);
    expect(range(1, 60).filter((n) => unlistedAt("blog", n) === dayOf(40))).toEqual(range(1, 30));
    expect(range(1, 60).filter((n) => unlistedAt("paper", n) === null)).toEqual(range(1, 60));
  });

  it("belongs to one feed: another feed that drops the same address loses its own item only", async () => {
    updateSource("paper", { enabled: true }, db);
    await refreshOnDay(0);
    await refreshOnDay(1, () => new Response(feed(range(56, 60))));
    expect((await refreshOnDay(32)).purged).toBe(10);
    expect(stored("blog")).toHaveLength(50);
    expect(stored("paper")).toHaveLength(60);
  });

  it("waits read in a feed that was switched off and on again", async () => {
    updateSource("paper", { enabled: true }, db);
    await refreshOnDay(0);
    readAll();
    const read = stored();
    updateSource("blog", { enabled: false }, db);
    expect((await refreshOnDay(31)).purged).toBe(0);
    updateSource("blog", { enabled: true }, db);
    expect(await refreshOnDay(40)).toEqual({ newCount: 0, errors: [], purged: 0 });
    expect(stored()).toEqual(read);
  });

  it("is untouched in the feed that an aborted refresh was fetching", async () => {
    updateSource("paper", { enabled: true }, db);
    await refreshOnDay(0);
    await refreshOnDay(1, () => new Response(feed(range(56, 60))));
    const controller = new AbortController();
    routes[PAPER] = async () => {
      await vi.waitFor(() => expect(getSource("blog", db)?.lastFetchedAt).toBe(clock.toISOString()));
      controller.abort();
      throw new DOMException("aborted", "AbortError");
    };
    clock = new Date("2026-11-06T12:00:00.000Z");
    const result = await refreshSources(db, { deps, now, retentionDays: 30, signal: controller.signal });
    expect(result).toEqual({ newCount: 0, errors: [], purged: 0 });
    expect(stored("blog")).toHaveLength(60);

    routes[PAPER] = () => new Response(null, { status: 304 });
    expect((await refreshOnDay(63)).purged).toBe(10);
    expect(stored("blog")).toHaveLength(50);
    expect(stored("paper")).toHaveLength(60);
  });

  it("is still listed when the outcome of its refresh could not be stored", async () => {
    await refreshOnDay(0);
    db.exec(`CREATE TRIGGER full_disk BEFORE UPDATE OF last_fetched_at ON sources
             BEGIN SELECT RAISE(ABORT, 'disk full'); END`);
    const failed = await refreshOnDay(31, () => new Response(feed(range(56, 60))));
    expect(failed).toEqual({ newCount: 0, errors: [{ sourceId: "blog", error: "disk full" }], purged: 0 });
    db.exec("DROP TRIGGER full_disk");
    expect((await refreshOnDay(62, () => new Response(null, { status: 304 }))).purged).toBe(0);
    expect(stored()).toHaveLength(60);
  });
});
