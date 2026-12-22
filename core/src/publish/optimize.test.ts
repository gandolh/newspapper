import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { randomBytes } from "node:crypto";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { optimizeOutputDir, PUBLISH_JPEG_QUALITY, slideFilesIn, writeSlides } from "./optimize.js";

const JPEG_MAGIC = Buffer.from([0xff, 0xd8, 0xff]);

async function noisyJpeg(width: number, height: number, quality: number): Promise<Buffer> {
  const raw = randomBytes(width * height * 3);
  return sharp(raw, { raw: { width, height, channels: 3 } })
    .jpeg({ quality })
    .toBuffer();
}

let tmpDir: string;

beforeEach(() => {
  tmpDir = mkdtempSync(join(tmpdir(), "np-optimize-test-"));
});

afterEach(() => {
  rmSync(tmpDir, { recursive: true, force: true });
});

describe("slideFilesIn", () => {
  it("matches slide-NN.jpg and ignores everything else", () => {
    writeFileSync(join(tmpDir, "slide-01.jpg"), "x");
    writeFileSync(join(tmpDir, "slide-02.jpg"), "x");
    writeFileSync(join(tmpDir, "slides.json"), "{}");
    writeFileSync(join(tmpDir, "caption.txt"), "hi");
    writeFileSync(join(tmpDir, "notes.jpg.bak"), "x");

    expect(slideFilesIn(tmpDir)).toEqual(["slide-01.jpg", "slide-02.jpg"]);
  });
});

describe("optimizeOutputDir and writeSlides", () => {
  it("encodes every slide at the same size and writes nothing until asked", async () => {
    const a = join(tmpDir, "slide-01.jpg");
    const b = join(tmpDir, "slide-02.jpg");
    writeFileSync(a, await noisyJpeg(400, 400, 100));
    writeFileSync(b, await noisyJpeg(300, 300, 100));
    writeFileSync(join(tmpDir, "slides.json"), "{}");
    const beforeA = readFileSync(a);
    const beforeB = readFileSync(b);

    const smaller = await optimizeOutputDir(tmpDir, PUBLISH_JPEG_QUALITY);

    expect(readFileSync(a).equals(beforeA)).toBe(true);
    expect(readFileSync(b).equals(beforeB)).toBe(true);

    writeSlides(smaller);

    for (const [path, before, side] of [
      [a, beforeA, 400],
      [b, beforeB, 300],
    ] as const) {
      const after = readFileSync(path);
      expect(after.subarray(0, 3)).toEqual(JPEG_MAGIC);
      expect(after.length).toBeLessThan(before.length);
      expect(await sharp(after).metadata()).toMatchObject({ width: side, height: side });
    }
    expect(readdirSync(tmpDir).sort()).toEqual(["slide-01.jpg", "slide-02.jpg", "slides.json"]);
  });

  it("leaves every slide as it was when one of them can't be written", async () => {
    const a = join(tmpDir, "slide-01.jpg");
    const b = join(tmpDir, "slide-02.jpg");
    writeFileSync(a, await noisyJpeg(300, 300, 100));
    writeFileSync(b, await noisyJpeg(300, 300, 100));
    const beforeA = readFileSync(a);
    const smaller = await optimizeOutputDir(tmpDir, PUBLISH_JPEG_QUALITY);
    mkdirSync(`${b}.next`);

    expect(() => writeSlides(smaller)).toThrow();

    expect(readFileSync(a).equals(beforeA)).toBe(true);
  });
});
