import sharp from "sharp";
import { readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const PUBLISH_JPEG_QUALITY = 85;

const SLIDE_FILE_RE = /^slide-\d+\.jpg$/i;

/** The rendered slide files in `dir`, in filename order. */
export function slideFilesIn(dir: string): string[] {
  return readdirSync(dir)
    .filter((name) => SLIDE_FILE_RE.test(name))
    .sort();
}

export interface SmallerSlide {
  path: string;
  data: Buffer;
}

export async function optimizeOutputDir(dir: string, quality: number = PUBLISH_JPEG_QUALITY): Promise<SmallerSlide[]> {
  const slides: SmallerSlide[] = [];
  for (const name of slideFilesIn(dir)) {
    const path = join(dir, name);
    slides.push({ path, data: await sharp(readFileSync(path)).jpeg({ quality, mozjpeg: true }).toBuffer() });
  }
  return slides;
}

export function writeSlides(slides: readonly SmallerSlide[]): void {
  const nextTo = (path: string): string => `${path}.next`;
  try {
    for (const { path, data } of slides) writeFileSync(nextTo(path), data);
    for (const { path } of slides) renameSync(nextTo(path), path);
  } catch (err) {
    for (const { path } of slides) rmSync(nextTo(path), { force: true });
    throw err;
  }
}
