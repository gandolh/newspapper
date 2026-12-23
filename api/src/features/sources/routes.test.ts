import { describe, expect, it } from "vitest";
import { addSource } from "@newspapper/core";
import { useSignedInApp } from "../../testing/signedInApp.js";
import { db } from "../../lib/db.js";

const { inject } = useSignedInApp();

describe("GET /api/sources", () => {
  it("returns an array", async () => {
    const res = await inject({ method: "GET", url: "/api/sources" });
    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.json())).toBe(true);
  });
});

describe("POST /api/sources validation", () => {
  it("400 when id missing", async () => {
    const res = await inject({
      method: "POST",
      url: "/api/sources",
      payload: { name: "Test", rss: "https://example.com/feed" },
    });
    expect(res.statusCode).toBe(400);
  });

  it("400 when rss missing", async () => {
    const res = await inject({
      method: "POST",
      url: "/api/sources",
      payload: { id: "test-src", name: "Test" },
    });
    expect(res.statusCode).toBe(400);
  });

  it("400 when category is not text", async () => {
    const res = await inject({
      method: "POST",
      url: "/api/sources",
      payload: { id: "bad-cat", name: "Bad", rss: "https://example.com/feed", category: 3 },
    });
    expect(res.statusCode).toBe(400);
  });
});

describe("a malformed source body", () => {
  it("answers 400 with the error body on create and on update, and stores nothing", async () => {
    const feed = "https://example.com/feed";
    for (const [payload, error] of [
      [{ id: 5, name: "Five", rss: feed }, "id, name, and rss are required"],
      [{ id: "five", name: "Five", rss: feed, enabled: "yes" }, "enabled must be true or false"],
      [["five"], "id, name, and rss are required"],
    ] as const) {
      const res = await inject({ method: "POST", url: "/api/sources", payload });
      expect(res.statusCode).toBe(400);
      expect(res.json()).toEqual({ error });
    }
    const list = (await inject({ method: "GET", url: "/api/sources" })).json<{ id: string }[]>();
    expect(list.map((source) => source.id)).not.toContain("five");

    const put = await inject({ method: "PUT", url: "/api/sources/bbc", payload: { rss: 7 } });
    expect(put.statusCode).toBe(400);
    expect(put.json()).toEqual({ error: "rss must be a string" });
  });
});

describe("source categories", () => {
  it("accepts and returns a category on create and update; blank means none", async () => {
    const created = await inject({
      method: "POST",
      url: "/api/sources",
      payload: {
        id: "cat-src",
        name: "Categorised",
        rss: "https://example.com/cat.xml",
        category: " Economie ",
      },
    });
    expect(created.statusCode).toBe(201);
    const find = (all: Array<{ id: string }>) => all.find((s) => s.id === "cat-src");
    expect(find(created.json())).toMatchObject({
      category: "Economie",
      lastFetchedAt: null,
      lastError: null,
    });

    const renamed = await inject({
      method: "PUT",
      url: "/api/sources/cat-src",
      payload: { category: "Politică" },
    });
    expect(find(renamed.json())).toMatchObject({ category: "Politică", name: "Categorised" });

    const cleared = await inject({
      method: "PUT",
      url: "/api/sources/cat-src",
      payload: { category: "" },
    });
    expect(find(cleared.json())).toMatchObject({ category: null });

    const listed = await inject({ method: "GET", url: "/api/sources" });
    expect(find(listed.json())).toMatchObject({ category: null });

    const bad = await inject({
      method: "PUT",
      url: "/api/sources/cat-src",
      payload: { category: ["x"] },
    });
    expect(bad.statusCode).toBe(400);

    await inject({ method: "DELETE", url: "/api/sources/cat-src" });
  });

  it("a source created without a category is uncategorized", async () => {
    const created = await inject({
      method: "POST",
      url: "/api/sources",
      payload: { id: "plain-src", name: "Plain", rss: "https://example.com/plain.xml" },
    });
    expect(created.json().find((s: { id: string }) => s.id === "plain-src").category).toBeNull();
    await inject({ method: "DELETE", url: "/api/sources/plain-src" });
  });
});

const listed = async () =>
  (await inject({ method: "GET", url: "/api/sources" })).json<{ id: string; name: string; rss: string }[]>();
const add = (id: string, name: string, rss: string) =>
  inject({ method: "POST", url: "/api/sources", payload: { id, name, rss } });

describe("a feed address that is already there", () => {
  const RSS = "https://ziar.example/rss";

  it("answers 409 naming the feed, on create and on update, and changes nothing", async () => {
    expect((await add("proba", "Ziarul de probă", RSS)).statusCode).toBe(201);
    expect((await add("altul", "Altul", "https://altul.example/rss")).statusCode).toBe(201);
    const taken = { error: "This feed is already in your list as Ziarul de probă." };

    const again = await add("proba-2", "Iar", RSS);
    expect([again.statusCode, again.json()]).toEqual([409, taken]);
    const moved = await inject({ method: "PUT", url: "/api/sources/altul", payload: { rss: RSS } });
    expect([moved.statusCode, moved.json()]).toEqual([409, taken]);
    expect((await listed()).find((s) => s.id === "altul")?.rss).toBe("https://altul.example/rss");

    const same = await inject({ method: "PUT", url: "/api/sources/proba", payload: { rss: RSS } });
    expect(same.statusCode).toBe(200);
  });

  it("stores one row when the same feed is added twice at once", async () => {
    const rss = "https://deodata.example/rss";
    const answers = await Promise.all([add("deodata", "Deodată", rss), add("deodata", "Deodată", rss)]);
    expect(answers.map((a) => a.statusCode).sort()).toEqual([201, 409]);
    expect((await listed()).filter((s) => s.rss === rss)).toHaveLength(1);
  });

  it("keeps its own message for an id that is taken", async () => {
    await add("luat", "Luat", "https://luat.example/rss");
    const res = await add("luat", "Luat", "https://liber.example/rss");
    expect([res.statusCode, res.json()]).toEqual([409, { error: 'Source with id "luat" already exists' }]);
  });
});

describe("a source's id", () => {
  it.each(["x/y", "a?b", "a#b", "Mare", "cu spatiu", "ș"])("refuses %s for a new feed", async (id) => {
    const res = await add(id, "Refuzat", "https://refuzat.example/rss");
    expect([res.statusCode, res.json()]).toEqual([400, { error: "id takes lower case letters, digits and dashes" }]);
  });

  it("lets an old id with a slash be changed and deleted", async () => {
    addSource({ id: "x/y", name: "Vechi", rss: "https://vechi.example/rss", enabled: true }, db());
    const put = await inject({ method: "PUT", url: "/api/sources/x%2Fy", payload: { name: "Nou" } });
    expect(put.statusCode).toBe(200);
    expect((await listed()).find((s) => s.id === "x/y")?.name).toBe("Nou");
    expect((await inject({ method: "DELETE", url: "/api/sources/x%2Fy" })).statusCode).toBe(200);
    expect((await listed()).find((s) => s.id === "x/y")).toBeUndefined();
  });
});
