import { describe, it, expect, afterAll, vi } from "vitest";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { mkdtemp, rm, readdir, writeFile } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import { tmpdir } from "node:os";
import { unzipSync } from "fflate";

import { htmlToJpeg } from "./screenshot.js";
import { nextOutputDir, reserveOutputDir, writeRun } from "./output.js";
import { renderSlides, zipRun, THUMB_FILE } from "./index.js";
import { probeChromium } from "./test-support/chromium.js";

const JPEG_MAGIC = Buffer.from([0xff, 0xd8, 0xff]);

function parseJpegDimensions(buf: Buffer): { width: number; height: number } {
  let offset = 2;
  while (offset < buf.length) {
    if (buf[offset] !== 0xff) throw new Error("Malformed JPEG marker");
    const marker = buf[offset + 1];
    if (marker === 0xc0 || marker === 0xc2) {
      const height = buf.readUInt16BE(offset + 5);
      const width = buf.readUInt16BE(offset + 7);
      return { width, height };
    }
    const length = buf.readUInt16BE(offset + 2);
    offset += 2 + length;
  }
  throw new Error("No SOF marker found");
}

const chromium = await probeChromium("render.test", "the rendered JPEG bytes");

afterAll(() => chromium.close());

describe("htmlToJpeg", () => {
  it("returns a JPEG with 1080×1080 dimensions", async (ctx) => {
    if (!chromium.orSkip((note) => ctx.skip(note))) return;

    const html =
      '<html><body style="margin:0"><div style="width:1080px;height:1080px;background:#a2391a"></div></body></html>';
    const buf = await htmlToJpeg(html);

    expect(buf.subarray(0, 3)).toEqual(JPEG_MAGIC);

    const { width, height } = parseJpegDimensions(buf);
    expect(width).toBe(1080);
    expect(height).toBe(1080);
  });

  it("respects custom dimensions", async (ctx) => {
    if (!chromium.orSkip((note) => ctx.skip(note))) return;

    const html =
      '<html><body style="margin:0"><div style="width:400px;height:300px;background:#111"></div></body></html>';
    const buf = await htmlToJpeg(html, { width: 400, height: 300 });

    expect(buf.subarray(0, 3)).toEqual(JPEG_MAGIC);
    const { width, height } = parseJpegDimensions(buf);
    expect(width).toBe(400);
    expect(height).toBe(300);
  });

  it("a lower quality produces a smaller file for the same image", async (ctx) => {
    if (!chromium.orSkip((note) => ctx.skip(note))) return;

    const html =
      '<html><body style="margin:0"><div style="width:600px;height:600px;' +
      'background:repeating-linear-gradient(45deg,#a2391a,#1a3ba2 3px,#2f9e44 6px,#f2b705 9px)">' +
      "</div></body></html>";

    const high = await htmlToJpeg(html, { width: 600, height: 600, quality: 95 });
    const low = await htmlToJpeg(html, { width: 600, height: 600, quality: 40 });

    expect(low.length).toBeLessThan(high.length);
  });
});

describe("reserveOutputDir", () => {
  it("two reservations with nothing written between them get distinct, existing dirs", async () => {
    const tmpRoot = await mkdtemp(join(tmpdir(), "rod-"));
    try {
      const a = reserveOutputDir("2024-01-15", tmpRoot);
      const b = reserveOutputDir("2024-01-15", tmpRoot);
      expect(a).toMatch(/2024-01-15-1$/);
      expect(b).toMatch(/2024-01-15-2$/);
      expect((await readdir(tmpRoot)).sort()).toEqual(["2024-01-15-1", "2024-01-15-2"]);
    } finally {
      await rm(tmpRoot, { recursive: true, force: true });
    }
  });

  it("skips a number another writer took after the scan", async () => {
    const tmpRoot = await mkdtemp(join(tmpdir(), "rod-race-"));
    try {
      expect(nextOutputDir("2024-01-15", tmpRoot)).toMatch(/-1$/);
      const { mkdirSync } = await import("node:fs");
      mkdirSync(join(tmpRoot, "2024-01-15-1"));
      expect(reserveOutputDir("2024-01-15", tmpRoot)).toMatch(/2024-01-15-2$/);
    } finally {
      await rm(tmpRoot, { recursive: true, force: true });
    }
  });

  it("a render names its folder before its first slide", async (ctx) => {
    if (!chromium.orSkip((note) => ctx.skip(note))) return;
    const tmpRoot = await mkdtemp(join(tmpdir(), "rod-folder-"));
    try {
      const seen: unknown[] = [];
      const { dir } = await renderSlides(["<html><body>A</body></html>"], {
        date: "2024-01-15",
        slidesJson: {},
        outputRoot: tmpRoot,
        onFolder: (folder) => seen.push(folder, existsSync(folder)),
        onProgress: (done) => seen.push(done),
      });
      expect(seen).toEqual([dir, true, 1]);
    } finally {
      await rm(tmpRoot, { recursive: true, force: true });
    }
  });

  it("two concurrent renders never share a directory", async (ctx) => {
    if (!chromium.orSkip((note) => ctx.skip(note))) return;
    const tmpRoot = await mkdtemp(join(tmpdir(), "rod-render-"));
    try {
      const page = (text: string) => `<html><body style="margin:0;width:1080px;height:1080px">${text}</body></html>`;
      const [a, b] = await Promise.all([
        renderSlides([page("A"), page("A2")], {
          date: "2024-01-15",
          slidesJson: { who: "A" },
          outputRoot: tmpRoot,
        }),
        renderSlides([page("B")], {
          date: "2024-01-15",
          slidesJson: { who: "B" },
          outputRoot: tmpRoot,
        }),
      ]);
      expect(a.dir).not.toBe(b.dir);
      expect((await readdir(a.dir)).filter((f) => f.startsWith("slide-"))).toHaveLength(2);
      expect((await readdir(b.dir)).filter((f) => f.startsWith("slide-"))).toHaveLength(1);
    } finally {
      await rm(tmpRoot, { recursive: true, force: true });
    }
  });
});

describe("reserveOutputDir, the folder's name", () => {
  const nameFor = (date: string) => {
    const tmpRoot = mkdtempSync(join(tmpdir(), "rod-name-"));
    try {
      const dir = reserveOutputDir(date, tmpRoot);
      expect(dirname(dir)).toBe(tmpRoot);
      return basename(dir);
    } finally {
      rmSync(tmpRoot, { recursive: true, force: true });
    }
  };

  it.each([
    ["22/12/2026", "22-12-2026-1"],
    ["22.12.2026", "22-12-2026-1"],
    ["22 decembrie 2026", "22-decembrie-2026-1"],
    ["..\\..\\/ 2026 /..", "2026-1"],
    ["Ajun_de Cra\u0306ciun", "Ajun_de-Cr\u0103ciun-1"],
    ["a".repeat(300), `${"a".repeat(40)}-1`],
    [`${"b".repeat(39)}/2026`, `${"b".repeat(39)}-1`],
  ])("%s becomes %s", (date, folder) => {
    expect(nameFor(date)).toBe(folder);
  });

  it("is today's date when nothing is left of the date", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2031, 2, 5, 12, 0, 0));
    try {
      expect(nameFor("../??!")).toBe("2031-03-05-1");
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("nextOutputDir", () => {
  it("returns -1 for an empty root", async () => {
    const tmpRoot = await mkdtemp(join(tmpdir(), "nod-empty-"));
    try {
      const dir = nextOutputDir("2024-01-15", tmpRoot);
      expect(dir).toMatch(/2024-01-15-1$/);
    } finally {
      await rm(tmpRoot, { recursive: true, force: true });
    }
  });

  it("increments past existing dirs", async () => {
    const tmpRoot = await mkdtemp(join(tmpdir(), "nod-existing-"));
    try {
      await import("node:fs").then(({ mkdirSync }) => {
        mkdirSync(join(tmpRoot, "2024-01-15-1"));
        mkdirSync(join(tmpRoot, "2024-01-15-2"));
      });

      const dir = nextOutputDir("2024-01-15", tmpRoot);
      expect(dir).toMatch(/2024-01-15-3$/);
    } finally {
      await rm(tmpRoot, { recursive: true, force: true });
    }
  });

  it("does not create the directory", async () => {
    const tmpRoot = await mkdtemp(join(tmpdir(), "nod-nocreate-"));
    try {
      const dir = nextOutputDir("2024-01-15", tmpRoot);
      const entries = await readdir(tmpRoot);
      expect(entries).toHaveLength(0);
      expect(dir).toBeTruthy();
    } finally {
      await rm(tmpRoot, { recursive: true, force: true });
    }
  });

  it("ignores other dates", async () => {
    const tmpRoot = await mkdtemp(join(tmpdir(), "nod-other-"));
    try {
      await import("node:fs").then(({ mkdirSync }) => {
        mkdirSync(join(tmpRoot, "2024-01-14-1"));
        mkdirSync(join(tmpRoot, "2024-01-14-99"));
      });

      const dir = nextOutputDir("2024-01-15", tmpRoot);
      expect(dir).toMatch(/2024-01-15-1$/);
    } finally {
      await rm(tmpRoot, { recursive: true, force: true });
    }
  });
});

describe("writeRun", () => {
  it("removes stale .png files already sitting in the target directory", async () => {
    const tmpRoot = await mkdtemp(join(tmpdir(), "write-run-stale-png-"));
    try {
      const dir = join(tmpRoot, "run-1");
      await import("node:fs").then(({ mkdirSync }) => mkdirSync(dir, { recursive: true }));
      await writeFile(join(dir, "1.png"), Buffer.from("stale"));
      await writeFile(join(dir, "2.png"), Buffer.from("stale"));

      await writeRun(dir, [{ name: "slide-01.jpg", data: Buffer.from("jpeg-bytes") }]);

      const entries = await readdir(dir);
      expect(entries).toEqual(["slide-01.jpg"]);
    } finally {
      await rm(tmpRoot, { recursive: true, force: true });
    }
  });

  it("throws only when every other write has ended", async () => {
    const dir = await mkdtemp(join(tmpdir(), "write-run-waits-"));
    try {
      const large = Buffer.alloc(32 * 1024 * 1024, 7);
      const sizeOfLarge = () => statSync(join(dir, "slide-02.jpg")).size;

      const thrown = await writeRun(dir, [
        { name: "missing/slide-01.jpg", data: "small" },
        { name: "slide-02.jpg", data: large },
      ]).then(
        () => "nothing",
        (error: unknown) => ({ error, size: sizeOfLarge() }),
      );

      expect(thrown).toMatchObject({
        error: { code: "ENOENT", path: join(dir, "missing/slide-01.jpg") },
        size: 33_554_432,
      });
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});

describe("renderSlides", () => {
  it("creates slide-01.jpg, slide-02.jpg, slides.json, caption.txt and fires progress", async (ctx) => {
    if (!chromium.orSkip((note) => ctx.skip(note))) return;

    const tmpRoot = await mkdtemp(join(tmpdir(), "render-slides-"));
    try {
      const red =
        '<html><body style="margin:0"><div style="width:1080px;height:1080px;background:red"></div></body></html>';
      const blue =
        '<html><body style="margin:0"><div style="width:1080px;height:1080px;background:blue"></div></body></html>';

      const progressCalls: [number, number][] = [];

      const result = await renderSlides([red, blue], {
        date: "2024-01-15",
        slidesJson: { title: "Test post", slides: [] },
        caption: "Hello caption",
        outputRoot: tmpRoot,
        onProgress: (done, total) => progressCalls.push([done, total]),
      });

      expect(progressCalls).toEqual([
        [1, 2],
        [2, 2],
      ]);

      const entries = await readdir(result.dir);
      expect(entries).toContain("slide-01.jpg");
      expect(entries).toContain("slide-02.jpg");
      expect(entries).toContain("slides.json");
      expect(entries).toContain("caption.txt");
      expect(entries.some((n) => n.endsWith(".png"))).toBe(false);

      expect(result.files[0]).toMatch(/slide-01\.jpg$/);
      expect(result.files[1]).toMatch(/slide-02\.jpg$/);
    } finally {
      await rm(tmpRoot, { recursive: true, force: true });
    }
  });

  it("omits caption.txt when caption is not provided", async (ctx) => {
    if (!chromium.orSkip((note) => ctx.skip(note))) return;

    const tmpRoot = await mkdtemp(join(tmpdir(), "render-nocap-"));
    try {
      const html =
        '<html><body style="margin:0"><div style="width:1080px;height:1080px;background:green"></div></body></html>';

      const result = await renderSlides([html], {
        date: "2024-01-16",
        slidesJson: {},
        outputRoot: tmpRoot,
      });

      const entries = await readdir(result.dir);
      expect(entries).not.toContain("caption.txt");
    } finally {
      await rm(tmpRoot, { recursive: true, force: true });
    }
  });
});

describe("a render that can't be written", () => {
  const page = '<html><body style="margin:0;width:1080px;height:1080px;background:#246"></body></html>';

  async function inOutputFolder(work: (root: string) => Promise<void>): Promise<void> {
    const root = await mkdtemp(join(tmpdir(), "render-unwritten-"));
    try {
      await work(root);
    } finally {
      chmodSync(root, 0o700);
      await rm(root, { recursive: true, force: true });
    }
  }

  async function renderWithFolderNamed(name: string, outputRoot: string, afterSlides?: () => void) {
    let dir = "";
    return renderSlides([page, page], {
      date: "2024-01-15",
      slidesJson: {},
      caption: "Hello",
      outputRoot,
      onFolder: (folder) => {
        dir = folder;
      },
      onProgress: (done, total) => {
        if (done < total) return;
        mkdirSync(join(dir, name));
        afterSlides?.();
      },
    });
  }

  const bytesIn = (dir: string) =>
    readdirSync(dir)
      .sort()
      .map((name) => [name, readFileSync(join(dir, name)).toString("base64")]);

  it("leaves no folder and says which file it was", async (ctx) => {
    if (!chromium.orSkip((note) => ctx.skip(note))) return;
    await inOutputFolder(async (root) => {
      await expect(renderWithFolderNamed("slides.json", root)).rejects.toMatchObject({
        code: "EISDIR",
        path: join(root, "2024-01-15-1", "slides.json"),
      });
      expect(readdirSync(root)).toEqual([]);
    });
  });

  it("leaves no folder when a slide can't be made", async (ctx) => {
    if (!chromium.orSkip((note) => ctx.skip(note))) return;
    await inOutputFolder(async (root) => {
      const options = { date: "2024-01-15", slidesJson: {}, outputRoot: root, quality: 101 };
      await expect(renderSlides([page], options)).rejects.toThrow("101");
      expect(readdirSync(root)).toEqual([]);
    });
  });

  it("leaves a finished render of the same day as it was", async (ctx) => {
    if (!chromium.orSkip((note) => ctx.skip(note))) return;
    await inOutputFolder(async (root) => {
      const { dir } = await renderSlides([page], {
        date: "2024-01-15",
        slidesJson: { who: "first" },
        outputRoot: root,
      });
      const before = bytesIn(dir);
      expect(before.map(([name]) => name)).toEqual(["slide-01.jpg", "slides.json", "thumb.jpg"]);

      await expect(renderWithFolderNamed("slides.json", root)).rejects.toMatchObject({
        path: join(root, "2024-01-15-2", "slides.json"),
      });

      expect(readdirSync(root)).toEqual(["2024-01-15-1"]);
      expect(bytesIn(dir)).toEqual(before);
    });
  });

  it("says why it failed when the folder can't be removed either", async (ctx) => {
    if (!chromium.orSkip((note) => ctx.skip(note))) return;
    await inOutputFolder(async (root) => {
      await expect(renderWithFolderNamed("slides.json", root, () => chmodSync(root, 0o500))).rejects.toMatchObject({
        code: "EISDIR",
        path: join(root, "2024-01-15-1", "slides.json"),
      });
    });
  });

  it("is a good render when only the thumbnail can't be", async (ctx) => {
    if (!chromium.orSkip((note) => ctx.skip(note))) return;
    await inOutputFolder(async (root) => {
      const run = await renderWithFolderNamed("thumb.jpg", root);
      expect(run.thumb).toBeUndefined();
      expect(run.files.map((file) => [basename(file), statSync(file).size > 0])).toEqual([
        ["slide-01.jpg", true],
        ["slide-02.jpg", true],
        ["slides.json", true],
        ["caption.txt", true],
      ]);
    });
  });
});

describe("zipRun", () => {
  it("round-trips file names through a ZIP archive", async (ctx) => {
    if (!chromium.orSkip((note) => ctx.skip(note))) return;

    const tmpRoot = await mkdtemp(join(tmpdir(), "zip-run-"));
    try {
      const html =
        '<html><body style="margin:0"><div style="width:1080px;height:1080px;background:#333"></div></body></html>';

      const { dir } = await renderSlides([html], {
        date: "2024-01-17",
        slidesJson: { test: true },
        caption: "zip test",
        outputRoot: tmpRoot,
      });

      const zipBuf = await zipRun(dir);

      const unzipped = unzipSync(new Uint8Array(zipBuf));
      const names = Object.keys(unzipped).sort();

      expect(names).toContain("slide-01.jpg");
      expect(names).toContain("slides.json");
      expect(names).toContain("caption.txt");
    } finally {
      await rm(tmpRoot, { recursive: true, force: true });
    }
  });
});

describe("zipRun while the slides are being optimised", () => {
  it("leaves out the half-made copy beside a slide", async () => {
    const dir = await mkdtemp(join(tmpdir(), "zip-next-"));
    try {
      await writeFile(join(dir, "slide-01.jpg"), "one");
      await writeFile(join(dir, "slide-01.jpg.next"), "half");

      const names = Object.keys(unzipSync(new Uint8Array(await zipRun(dir))));

      expect(names).toEqual(["slide-01.jpg"]);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});

describe("the grid thumbnail", () => {
  it("a render writes a 220 px thumb.jpg, far smaller than the slide, and the export leaves it out", async (ctx) => {
    if (!chromium.orSkip((note) => ctx.skip(note))) return;
    const tmpRoot = await mkdtemp(join(tmpdir(), "thumb-"));
    try {
      const noisy = Array.from(
        { length: 400 },
        (_, i) =>
          `<div style="position:absolute;left:${(i * 37) % 1080}px;top:${(i * 53) % 1080}px;width:60px;height:60px;background:hsl(${i * 47},70%,50%)"></div>`,
      ).join("");
      const run = await renderSlides(
        [`<html><body style="margin:0;width:1080px;height:1080px">${noisy}</body></html>`],
        {
          date: "2024-02-02",
          slidesJson: {},
          outputRoot: tmpRoot,
        },
      );
      expect(run.thumb).toBe(join(run.dir, THUMB_FILE));
      const sharp = (await import("sharp")).default;
      const meta = await sharp(run.thumb).metadata();
      expect([meta.width, meta.height]).toEqual([220, 220]);
      const { statSync } = await import("node:fs");
      const slideBytes = statSync(join(run.dir, "slide-01.jpg")).size;
      const thumbBytes = statSync(run.thumb!).size;
      expect(thumbBytes * 5).toBeLessThan(slideBytes);
      expect(run.files.some((f) => f.endsWith(THUMB_FILE))).toBe(false);
      const names = Object.keys(unzipSync(new Uint8Array(await zipRun(run.dir))));
      expect(names).not.toContain(THUMB_FILE);
      expect(names).toContain("slide-01.jpg");
      process.stderr.write(`[thumb] slide-01 ${slideBytes} bytes, thumb ${thumbBytes} bytes\n`);
    } finally {
      await rm(tmpRoot, { recursive: true, force: true });
    }
  });
});
