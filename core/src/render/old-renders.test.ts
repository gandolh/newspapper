import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { getDb, type DB } from "../storage/db.js";
import { createPost, setPostStatus } from "../storage/posts.js";
import { listRenders, markRenderOptimized, recordRender } from "../storage/renders.js";
import { removeOldRenders, whileInUse } from "./old-renders.js";

let tmp: string;
let output: string;
let db: DB;
let outputBefore: string | undefined;

beforeEach(() => {
  tmp = mkdtempSync(join(tmpdir(), "np-old-renders-"));
  output = join(tmp, "output");
  mkdirSync(output);
  outputBefore = process.env["OUTPUT_DIR"];
  process.env["OUTPUT_DIR"] = output;
  db = getDb(join(tmp, "test.db"));
});

afterEach(() => {
  db.close();
  if (outputBefore === undefined) delete process.env["OUTPUT_DIR"];
  else process.env["OUTPUT_DIR"] = outputBefore;
  rmSync(tmp, { recursive: true, force: true });
});

const newPost = () => createPost(db, { title: "Post", markup: "<head></head><body></body>" }).id;

function folder(path: string): string {
  mkdirSync(path, { recursive: true });
  writeFileSync(join(path, "slide-01.jpg"), "a slide");
  return path;
}

function render(postId: number, name: string, { at = "2026-06-01T10:00:00.000Z", smaller = false } = {}): number {
  return row(postId, folder(join(output, name)), { at, smaller });
}

function row(postId: number, outputDir: string, { at = "2026-06-01T10:00:00.000Z", smaller = false } = {}): number {
  const { id } = recordRender(db, { postId, outputDir, slideCount: 1 });
  db.prepare("UPDATE renders SET created_at = ? WHERE id = ?").run(at, id);
  if (smaller) markRenderOptimized(db, id);
  return id;
}

function publish(postId: number, at: string): void {
  setPostStatus(db, postId, "published");
  db.prepare("UPDATE posts SET published_at = ? WHERE id = ?").run(at, postId);
}

const rows = (postId: number) => listRenders(db, postId).map(({ id }) => id);
const folders = () => readdirSync(output).sort();

describe("the older renders of a post", () => {
  it("go with their folders, and the newest stays", () => {
    const post = newPost();
    render(post, "a");
    render(post, "b");
    const newest = render(post, "c");
    expect(removeOldRenders(db, post)).toEqual([]);
    expect(folders()).toEqual(["c"]);
    expect(rows(post)).toEqual([newest]);
  });

  it("go without the renders of another post", () => {
    const post = newPost();
    const other = newPost();
    const others = [render(other, "other-1"), render(other, "other-2")];
    render(post, "a");
    render(post, "b");
    removeOldRenders(db, post);
    expect(folders()).toEqual(["b", "other-1", "other-2"]);
    expect(rows(other)).toEqual(others.reverse());
  });

  it("go when their folder is already gone", () => {
    const post = newPost();
    render(post, "a");
    const newest = render(post, "b");
    rmSync(join(output, "a"), { recursive: true });
    expect(removeOldRenders(db, post)).toEqual([]);
    expect(rows(post)).toEqual([newest]);
  });
});

describe("the published render", () => {
  it("stays beside the newest, and goes when the post is a draft again", () => {
    const post = newPost();
    render(post, "never published", { at: "2026-06-01T09:00:00.000Z" });
    render(post, "published", { at: "2026-06-01T10:00:00.000Z", smaller: true });
    publish(post, "2026-06-01T11:00:00.000Z");
    render(post, "edited", { at: "2026-06-01T12:00:00.000Z" });
    render(post, "newest", { at: "2026-06-01T13:00:00.000Z" });
    removeOldRenders(db, post);
    expect(folders()).toEqual(["newest", "published"]);

    setPostStatus(db, post, "draft");
    removeOldRenders(db, post);
    expect(folders()).toEqual(["newest"]);
  });

  it("is not the one of a later publish that was refused", () => {
    const post = newPost();
    render(post, "published", { at: "2026-06-01T10:00:00.000Z", smaller: true });
    publish(post, "2026-06-01T11:00:00.000Z");
    render(post, "refused", { at: "2026-06-01T12:00:00.000Z", smaller: true });
    render(post, "newest", { at: "2026-06-01T13:00:00.000Z" });
    removeOldRenders(db, post);
    expect(folders()).toEqual(["newest", "published"]);
  });

  it("is the later one of a post that was published twice", () => {
    const post = newPost();
    render(post, "first time", { at: "2026-06-01T09:00:00.000Z", smaller: true });
    render(post, "second time", { at: "2026-06-01T10:00:00.000Z", smaller: true });
    publish(post, "2026-06-01T10:00:00.000Z");
    render(post, "newest", { at: "2026-06-01T12:00:00.000Z" });
    removeOldRenders(db, post);
    expect(folders()).toEqual(["newest", "second time"]);
  });

  it("is not a newer one that was never published", () => {
    const post = newPost();
    render(post, "published", { at: "2026-06-01T09:00:00.000Z", smaller: true });
    render(post, "made while it was published", { at: "2026-06-01T09:30:00.000Z" });
    publish(post, "2026-06-01T10:00:00.000Z");
    render(post, "newest", { at: "2026-06-01T12:00:00.000Z" });
    removeOldRenders(db, post);
    expect(folders()).toEqual(["newest", "published"]);
  });

  it("stays when the clock went back between the render and the publish", () => {
    const post = newPost();
    render(post, "never published", { at: "2026-06-01T09:00:00.000Z" });
    render(post, "published", { at: "2026-06-01T10:00:25.000Z", smaller: true });
    publish(post, "2026-06-01T10:00:00.000Z");
    render(post, "newest", { at: "2026-06-01T12:00:00.000Z" });
    removeOldRenders(db, post);
    expect(folders()).toEqual(["newest", "published"]);
  });
});

describe("a render in use", () => {
  function work() {
    let end!: (failure?: Error) => void;
    const ended = new Promise<string>((resolve, reject) => {
      end = (failure) => (failure ? reject(failure) : resolve("done"));
    });
    return { end, run: () => ended };
  }

  it("stays until the work with it ends", async () => {
    const post = newPost();
    const used = render(post, "used");
    render(post, "newest");
    const publishing = work();
    const using = whileInUse(used, publishing.run);
    removeOldRenders(db, post);
    expect(folders()).toEqual(["newest", "used"]);

    publishing.end();
    expect(await using).toBe("done");
    removeOldRenders(db, post);
    expect(folders()).toEqual(["newest"]);
  });

  it("stays while one of two works with it is left", async () => {
    const post = newPost();
    const used = render(post, "used");
    render(post, "newest");
    const [publishing, exporting] = [work(), work()];
    const both = [whileInUse(used, publishing.run), whileInUse(used, exporting.run)];
    publishing.end();
    await both[0];
    removeOldRenders(db, post);
    expect(folders()).toEqual(["newest", "used"]);

    exporting.end();
    await both[1];
    removeOldRenders(db, post);
    expect(folders()).toEqual(["newest"]);
  });

  it("goes after a work that failed", async () => {
    const post = newPost();
    const used = render(post, "used");
    render(post, "newest");
    const publishing = work();
    const using = whileInUse(used, publishing.run);
    publishing.end(new Error("a slide can't be read"));
    await expect(using).rejects.toThrow("a slide can't be read");
    removeOldRenders(db, post);
    expect(folders()).toEqual(["newest"]);
  });
});

describe("a row that names another place", () => {
  const places: Record<string, () => string> = {
    "a folder elsewhere": () => folder(join(tmp, "elsewhere")),
    "a folder next to the output folder, by its name": () => `${output}/../${basename(folder(join(tmp, "beside")))}`,
    "the folder above": () => `${output}/..`,
    "the output folder": () => output,
    "the output folder, with a dot": () => `${output}/.`,
    "the output folder, with a slash": () => `${output}/`,
    "a folder inside a render": () => folder(join(output, "deep", "inside")),
    "a relative path": () => "newest",
    "an empty path": () => "",
    "a link that leads out": () => {
      symlinkSync(folder(join(tmp, "elsewhere")), join(output, "link"));
      return join(output, "link");
    },
    "a file": () => {
      writeFileSync(join(output, "file"), "not a folder");
      return join(output, "file");
    },
  };
  const everything = () => readdirSync(tmp, { recursive: true }).sort();

  it.each(Object.keys(places))("stays, and so does what is there: %s", (place) => {
    const post = newPost();
    const stray = row(post, places[place]!());
    const newest = render(post, "newest");
    const before = everything();
    expect(removeOldRenders(db, post).map(({ render }) => render.id)).toEqual([stray]);
    expect(everything()).toEqual(before);
    expect(rows(post)).toEqual([newest, stray]);
  });
});

describe("a folder that can't be removed", () => {
  it("keeps its row, lets the others go, and goes with the next render", () => {
    const post = newPost();
    render(post, "older than the locked one");
    const locked = render(post, "locked");
    render(post, "a");
    const newest = render(post, "newest");
    chmodSync(join(output, "locked"), 0o555);
    try {
      const [staying, ...more] = removeOldRenders(db, post);
      expect(staying).toMatchObject({ render: { id: locked }, reason: { code: "EACCES" } });
      expect(more).toEqual([]);
    } finally {
      chmodSync(join(output, "locked"), 0o755);
    }
    expect(folders()).toEqual(["locked", "newest"]);
    expect(rows(post)).toEqual([newest, locked]);

    expect(removeOldRenders(db, post)).toEqual([]);
    expect(folders()).toEqual(["newest"]);
    expect(rows(post)).toEqual([newest]);
  });
});

describe("a folder that two rows name", () => {
  it("stays for the render of another post that has it", () => {
    const [post, other] = [newPost(), newPost()];
    const old = render(post, "reused");
    row(other, join(output, "reused"));
    const newest = render(post, "newest");
    expect(removeOldRenders(db, post)).toHaveLength(1);
    expect(existsSync(join(output, "reused", "slide-01.jpg"))).toBe(true);
    expect(rows(post)).toEqual([newest, old]);
  });

  it("stays for the post's newest render", () => {
    const post = newPost();
    render(post, "reused");
    row(post, join(output, "reused"));
    expect(removeOldRenders(db, post)).toHaveLength(1);
    expect(existsSync(join(output, "reused", "slide-01.jpg"))).toBe(true);
  });

  it("goes when both are older", () => {
    const post = newPost();
    render(post, "reused");
    row(post, join(output, "reused"));
    const newest = render(post, "newest");
    expect(removeOldRenders(db, post)).toEqual([]);
    expect(folders()).toEqual(["newest"]);
    expect(rows(post)).toEqual([newest]);
  });
});
