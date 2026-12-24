import { chmodSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createPost, findPost, listRenders, recordRender, setPostStatus, sourceHash } from "@newspapper/core";
import sharp from "sharp";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../../app.js";
import { loadConfig } from "../../config.js";
import { db as appDb } from "../../lib/db.js";
import { useSignedInApp } from "../../testing/signedInApp.js";
import { signInCookie } from "../../testing/ward.js";

const { inject } = useSignedInApp();

describe("GET /api/posts", () => {
  it("returns an array", async () => {
    const res = await inject({ method: "GET", url: "/api/posts" });
    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.json())).toBe(true);
  });
});

describe("GET /api/posts/:id", () => {
  it("404 for non-existent post", async () => {
    const res = await inject({ method: "GET", url: "/api/posts/999999" });
    expect(res.statusCode).toBe(404);
  });
});

describe("POST /api/posts + PUT /api/posts/:id", () => {
  const markup = `<head>
<title>A saved post</title>
<description>Derived, not sent.</description>
<keywords>budget, tax</keywords>
</head>

<body>
<Slide>
  <Heading>A saved post</Heading>
</Slide>
</body>
`;

  it("400 when the body carries no markup", async () => {
    const res = await inject({ method: "POST", url: "/api/posts", payload: { theme: "x" } });
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toMatch(/markup/);
  });

  it("derives the index columns from the markup head", async () => {
    const created = await inject({ method: "POST", url: "/api/posts", payload: { markup } });
    expect(created.statusCode).toBe(201);
    const post = created.json();
    expect(post.title).toBe("A saved post");
    expect(post.description).toBe("Derived, not sent.");
    expect(post.keywords.sort()).toEqual(["budget", "tax"]);
    expect(post.markup).toBe(markup);

    const renamed = markup.replace("<title>A saved post</title>", "<title>Renamed</title>");
    const updated = await inject({
      method: "PUT",
      url: `/api/posts/${post.id}`,
      payload: { markup: renamed },
    });
    expect(updated.statusCode).toBe(200);
    expect(updated.json().title).toBe("Renamed");

    const removed = await inject({ method: "DELETE", url: `/api/posts/${post.id}` });
    expect(removed.statusCode).toBe(200);
  });

  it("falls back rather than refusing a half-typed head", async () => {
    const res = await inject({
      method: "POST",
      url: "/api/posts",
      payload: { markup: "<body>\n  <Slide />\n</body>\n" },
    });
    expect(res.statusCode).toBe(201);
    expect(res.json().title).toBe("Untitled post");
    await inject({ method: "DELETE", url: `/api/posts/${res.json().id}` });
  });

  it("400 when markup is missing on an update", async () => {
    const res = await inject({ method: "PUT", url: "/api/posts/1", payload: {} });
    expect(res.statusCode).toBe(400);
  });

  it("404 for a non-existent post even with valid markup", async () => {
    const res = await inject({ method: "PUT", url: "/api/posts/999999", payload: { markup } });
    expect(res.statusCode).toBe(404);
  });
});

describe("POST /api/posts with a key", () => {
  const key = "3f0d9a52-6c1e-4b7a-9d43-5e8f1a2b3c4d";
  const send = (title: string, named: string | undefined) =>
    inject({
      method: "POST",
      url: "/api/posts",
      payload: { markup: `<head><title>${title}</title></head><body />`, key: named },
    });

  it("answers a repeat with the post that is there, holding the repeat's text", async () => {
    const first = await send("One", key);
    const second = await send("Two", key);
    expect(second.statusCode).toBe(201);
    expect(second.json()).toMatchObject({ id: first.json().id, title: "Two" });
    expect(second.body).not.toContain(key);
    const list = (await inject({ method: "GET", url: "/api/posts" })).json<{ id: number; title: string }[]>();
    expect(list.map((p) => p.title)).toEqual(["Two"]);
    await inject({ method: "DELETE", url: `/api/posts/${first.json().id}` });
  });

  it("400 for a key that is not a UUID", async () => {
    const res = await send("One", "abc");
    expect(res.statusCode).toBe(400);
    expect(res.json()).toEqual({ error: "key must be a UUID" });
  });

  it("400 for a body that is not an object, as on an update", async () => {
    const res = await inject({ method: "POST", url: "/api/posts", payload: ["<body />"] });
    expect(res.statusCode).toBe(400);
    expect(res.json()).toEqual({ error: "markup is required and must be a string" });
  });
});

describe("a save that says which version it is based on", () => {
  const wzd = (words: string) => `<head><title>${words}</title></head><body>${words}</body>`;
  const key = "7c1b5e0e-2f0a-4c59-8f43-0f6d1f7f9a11";

  const create = (words: string, more: object = {}) =>
    inject({ method: "POST", url: "/api/posts", payload: { markup: wzd(words), ...more } });
  const read = async (id: number) => (await inject({ method: "GET", url: `/api/posts/${id}` })).json();
  const update = (id: number, words: string, basedOn?: string | null) =>
    inject({ method: "PUT", url: `/api/posts/${id}`, payload: { markup: wzd(words), basedOn } });
  const remove = (id: number) => inject({ method: "DELETE", url: `/api/posts/${id}` });

  it("answers 409 with the post as it is, when another window saved meanwhile", async () => {
    const { id, version } = (await create("opened")).json();
    const newer = (await update(id, "first window", version)).json();
    expect(newer.title).toBe("first window");

    const refused = await update(id, "second window", version);
    expect(refused.statusCode).toBe(409);
    expect(refused.json()).toEqual({ error: "This post was changed somewhere else.", post: newer });
    expect(await read(id)).toEqual(newer);

    const kept = await update(id, "second window", refused.json().post.version);
    expect(kept.statusCode).toBe(200);
    expect((await read(id)).title).toBe("second window");
    await remove(id);
  });

  it("is stored without a version, as from a page of an older release", async () => {
    const { id } = (await create("opened")).json();
    await update(id, "first window");
    expect((await update(id, "second window")).statusCode).toBe(200);
    expect((await read(id)).title).toBe("second window");
    await remove(id);
  });

  it("refuses the repeat of a first save, with the post it made", async () => {
    const first = (await create("one", { key, basedOn: null })).json();
    const repeat = await create("two", { key, basedOn: null });
    expect(repeat.statusCode).toBe(409);
    expect(repeat.json().post).toEqual(first);
    expect((await read(first.id)).title).toBe("one");
    await remove(first.id);
  });

  it("goes through after Unpublish, which changes no text", async () => {
    const { id, version } = (await create("opened")).json();
    await inject({ method: "PUT", url: `/api/posts/${id}/status`, payload: { status: "draft" } });
    expect((await update(id, "next", version)).statusCode).toBe(200);
    await remove(id);
  });

  it("400 for a version that is no string", async () => {
    const { id } = (await create("opened")).json();
    const res = await inject({ method: "PUT", url: `/api/posts/${id}`, payload: { markup: wzd("x"), basedOn: 5 } });
    expect(res.statusCode).toBe(400);
    expect(res.json()).toEqual({ error: "basedOn must be a string or null" });
    await remove(id);
  });
});

describe("DELETE /api/posts/:id", () => {
  it("404 for non-existent post", async () => {
    const res = await inject({ method: "DELETE", url: "/api/posts/999999" });
    expect(res.statusCode).toBe(404);
  });

  describe("and the rendered slides", () => {
    let output: string;
    let outputBefore: string | undefined;

    beforeEach(() => {
      output = mkdtempSync(join(tmpdir(), "np-delete-"));
      outputBefore = process.env["OUTPUT_DIR"];
      process.env["OUTPUT_DIR"] = output;
    });

    afterEach(() => {
      if (outputBefore === undefined) delete process.env["OUTPUT_DIR"];
      else process.env["OUTPUT_DIR"] = outputBefore;
      rmSync(output, { recursive: true, force: true });
    });

    function folder(name: string): string {
      const dir = join(output, name);
      mkdirSync(dir);
      writeFileSync(join(dir, "slide-01.jpg"), `the slide of ${name}`);
      return dir;
    }

    function postWith(...names: string[]): number {
      const { id } = createPost(appDb(), { title: "Night trams", markup: "<body />" });
      for (const name of names) recordRender(appDb(), { postId: id, outputDir: folder(name), slideCount: 1 });
      return id;
    }

    const files = () =>
      readdirSync(output, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile())
        .map((entry) => readFileSync(join(entry.parentPath, entry.name), "utf8"))
        .sort();
    const slidesOf = (...names: string[]) => names.map((name) => `the slide of ${name}`);
    const remove = (id: number) => inject({ method: "DELETE", url: `/api/posts/${id}` });

    it("go with a draft, and nothing else does", async () => {
      const post = postWith("draft-1", "draft-2");
      const other = postWith("other-1", "other-2");
      folder("no row names it");
      const others = listRenders(appDb(), other);
      const res = await remove(post);
      expect(res.statusCode).toBe(200);
      expect(res.json()).toEqual({ id: post, deleted: true });
      expect(findPost(appDb(), post)).toBeUndefined();
      expect(files()).toEqual(slidesOf("no row names it", "other-1", "other-2"));
      expect(readdirSync(output)).toHaveLength(3);
      expect(listRenders(appDb(), other)).toEqual(others);
    });

    it("stay when the post is published", async () => {
      const post = postWith("published-1", "published-2");
      setPostStatus(appDb(), post, "published");
      expect((await remove(post)).json()).toEqual({ id: post, deleted: true });
      expect(files()).toEqual(slidesOf("published-1", "published-2"));
    });

    it("go when the post was published and is a draft again", async () => {
      const post = postWith("published-1");
      setPostStatus(appDb(), post, "published");
      await inject({ method: "PUT", url: `/api/posts/${post}/status`, payload: { status: "draft" } });
      expect((await remove(post)).statusCode).toBe(200);
      expect(readdirSync(output)).toEqual([]);
    });

    it("stay when the database refuses the delete, and so does the post", async () => {
      const post = postWith("draft-1");
      appDb().exec(`CREATE TEMP TRIGGER refuse_delete BEFORE DELETE ON posts BEGIN SELECT RAISE(ABORT, 'no'); END`);
      try {
        expect((await remove(post)).statusCode).toBe(500);
      } finally {
        appDb().exec("DROP TRIGGER refuse_delete");
      }
      expect(findPost(appDb(), post)).toBeDefined();
      expect(files()).toEqual(slidesOf("draft-1"));
    });

    it("don't stop the delete when a folder can't be removed, and the log says which and why", async () => {
      const lines: string[] = [];
      const stream = { write: (line: string) => void lines.push(line) };
      const server = await buildApp(loadConfig({}), {
        server: { logger: { level: "warn", stream } },
        wardClient: null,
      });
      const post = postWith("draft-1", "locked", "draft-2");
      const locked = listRenders(appDb(), post)[1]!;
      chmodSync(locked.outputDir, 0o555);
      try {
        const { cookies } = await signInCookie();
        const res = await server.inject({ method: "DELETE", url: `/api/posts/${post}`, cookies });
        expect(res.statusCode).toBe(200);
        expect(res.json()).toEqual({ id: post, deleted: true });
        expect(findPost(appDb(), post)).toBeUndefined();
        expect(files()).toEqual(slidesOf("locked"));
        expect(lines.map((line) => JSON.parse(line) as unknown)).toMatchObject([
          { renderId: locked.id, folder: locked.outputDir, err: { code: "EACCES" } },
        ]);
      } finally {
        chmodSync(locked.outputDir, 0o755);
        await server.close();
      }
    });
  });
});

describe("post theme validation", () => {
  const markup = "<body>\n  <Slide />\n</body>\n";

  it("400 rather than storing a theme loadTheme would later throw on", async () => {
    const res = await inject({
      method: "POST",
      url: "/api/posts",
      payload: { markup, theme: "no-such-theme" },
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toMatch(/theme/i);
  });

  it('treats a blank theme as "use the default" rather than rejecting it', async () => {
    const res = await inject({
      method: "POST",
      url: "/api/posts",
      payload: { markup, theme: "" },
    });
    expect(res.statusCode).toBe(201);
    expect(res.json().theme).toBe("warm-industrial-1");
    await inject({ method: "DELETE", url: `/api/posts/${res.json().id}` });
  });

  it("400 on an update to an unknown theme, leaving the stored one alone", async () => {
    const created = await inject({ method: "POST", url: "/api/posts", payload: { markup } });
    const { id, theme } = created.json();
    const res = await inject({
      method: "PUT",
      url: `/api/posts/${id}`,
      payload: { markup, theme: "no-such-theme" },
    });
    expect(res.statusCode).toBe(400);
    const after = await inject({ method: "GET", url: `/api/posts/${id}` });
    expect(after.json().theme).toBe(theme);
    await inject({ method: "DELETE", url: `/api/posts/${id}` });
  });
});

describe("PUT /api/posts/:id/status", () => {
  it("refuses to publish, naming Publish, and the post stays a draft", async () => {
    const created = await inject({ method: "POST", url: "/api/posts", payload: { markup: "<body />" } });
    const { id } = created.json<{ id: number }>();

    const res = await inject({ method: "PUT", url: `/api/posts/${id}/status`, payload: { status: "published" } });
    expect(res.statusCode).toBe(400);
    expect(res.json()).toEqual({ error: "status must be 'draft'. To publish a post, use Publish" });
    const after = await inject({ method: "GET", url: `/api/posts/${id}` });
    expect(after.json()).toMatchObject({ status: "draft", publishedAt: null });

    await inject({ method: "DELETE", url: `/api/posts/${id}` });
  });

  it("404 for a non-existent post", async () => {
    const res = await inject({ method: "PUT", url: "/api/posts/999999/status", payload: { status: "draft" } });
    expect(res.statusCode).toBe(404);
  });
});

describe("POST /api/posts/:id/publish", () => {
  it("404 for a non-existent post", async () => {
    const res = await inject({ method: "POST", url: "/api/posts/999999/publish" });
    expect(res.statusCode).toBe(404);
  });

  it("409 for a post that has not been rendered", async () => {
    const created = await inject({
      method: "POST",
      url: "/api/posts",
      payload: { markup: "<body>\n  <Slide />\n</body>\n" },
    });
    const { id } = created.json();
    const res = await inject({ method: "POST", url: `/api/posts/${id}/publish` });
    expect(res.statusCode).toBe(409);
    await inject({ method: "DELETE", url: `/api/posts/${id}` });
  });

  it("404 with no path when the render output directory is gone", async () => {
    const created = await inject({
      method: "POST",
      url: "/api/posts",
      payload: { markup: "<body>\n  <Slide />\n</body>\n" },
    });
    const { id } = created.json();
    const gone = join(tmpdir(), "newspapper-output-that-does-not-exist", "2026-10-02-1");
    recordRender(appDb(), { postId: id, outputDir: gone, slideCount: 1 });
    const res = await inject({ method: "POST", url: `/api/posts/${id}/publish` });
    expect(res.statusCode).toBe(404);
    expect(res.json()).toEqual({ error: "Output directory no longer exists" });
    expect(res.body).not.toContain(tmpdir());
    await inject({ method: "DELETE", url: `/api/posts/${id}` });
  });
});

describe("publishing a post that was edited after its render", () => {
  it("answers 409 and says to render again, and the post stays a draft", async () => {
    const created = await inject({ method: "POST", url: "/api/posts", payload: { markup: "<body />" } });
    const post = created.json<{ id: number; theme: string; markup: string }>();
    const dir = mkdtempSync(join(tmpdir(), "np-publish-older-"));
    try {
      recordRender(appDb(), { postId: post.id, outputDir: dir, slideCount: 1, sourceHash: sourceHash(post) });
      await inject({ method: "PUT", url: `/api/posts/${post.id}`, payload: { markup: "<body>edited</body>" } });
      const res = await inject({ method: "POST", url: `/api/posts/${post.id}/publish` });
      expect(res.statusCode).toBe(409);
      expect(res.json()).toEqual({ error: "The text changed after the last render. Render it again, then publish." });
      const after = await inject({ method: "GET", url: `/api/posts/${post.id}` });
      expect(after.json()).toMatchObject({ status: "draft", publishedAt: null });
    } finally {
      rmSync(dir, { recursive: true, force: true });
      await inject({ method: "DELETE", url: `/api/posts/${post.id}` });
    }
  });
});

describe("a malformed post body", () => {
  it("answers 400 with the error body on create and on update", async () => {
    const created = await inject({ method: "POST", url: "/api/posts", payload: { markup: "<body />" } });
    const { id } = created.json<{ id: number }>();
    for (const [payload, error] of [
      [{ markup: 5 }, "markup is required and must be a string"],
      [["<body />"], "markup is required and must be a string"],
      [{ markup: "<body />", theme: 5 }, "theme must be a string"],
    ] as const) {
      const res = await inject({ method: "PUT", url: `/api/posts/${id}`, payload });
      expect(res.statusCode).toBe(400);
      expect(res.json()).toEqual({ error });
    }
    expect((await inject({ method: "GET", url: `/api/posts/${id}` })).json()).toMatchObject({ markup: "<body />" });
    await inject({ method: "DELETE", url: `/api/posts/${id}` });
  });
});

describe("the publish reply", () => {
  it("leaves the render's server path out", async () => {
    const created = await inject({ method: "POST", url: "/api/posts", payload: { markup: "<body />" } });
    const post = created.json<{ id: number; theme: string; markup: string }>();
    const { id } = post;
    const dir = mkdtempSync(join(tmpdir(), "np-publish-"));
    try {
      await sharp({ create: { width: 8, height: 8, channels: 3, background: "#808080" } })
        .jpeg()
        .toFile(join(dir, "slide-01.jpg"));
      recordRender(appDb(), { postId: id, outputDir: dir, slideCount: 1, sourceHash: sourceHash(post) });
      const res = await inject({ method: "POST", url: `/api/posts/${id}/publish` });
      expect(res.statusCode).toBe(200);
      const body = res.json<{ render: Record<string, unknown>; reencoded: number }>();
      expect(Object.keys(body.render)).toEqual(["id", "postId", "slideCount", "optimized", "createdAt"]);
      expect(body.reencoded).toBe(1);
      expect(res.body).not.toContain(dir);

      const published = await inject({ method: "GET", url: `/api/posts/${id}` });
      expect(published.json()).toMatchObject({ status: "published", version: created.json().version });
      const draft = await inject({ method: "PUT", url: `/api/posts/${id}/status`, payload: { status: "draft" } });
      expect(draft.statusCode).toBe(200);
      expect(draft.json()).toMatchObject({ status: "draft" });
    } finally {
      rmSync(dir, { recursive: true, force: true });
      await inject({ method: "DELETE", url: `/api/posts/${id}` });
    }
  });
});

describe("GET /api/keywords", () => {
  it("names each keyword that a post has, sorted, and none that no post has", async () => {
    const make = (keywords: string) =>
      inject({
        method: "POST",
        url: "/api/posts",
        payload: { markup: `<head><title>K</title><keywords>${keywords}</keywords></head><body></body>` },
      });
    const kept = await make("zz-zebra, zz-ăsta");
    const gone = await make("zz-gone");
    await inject({ method: "DELETE", url: `/api/posts/${gone.json().id}` });

    const res = await inject({ method: "GET", url: "/api/keywords" });
    expect(res.statusCode).toBe(200);
    expect(res.json<string[]>().filter((k) => k.startsWith("zz-"))).toEqual(["zz-ăsta", "zz-zebra"]);
    await inject({ method: "DELETE", url: `/api/posts/${kept.json().id}` });
  });
});
