import { lstatSync, rmSync } from "node:fs";
import { basename, join } from "node:path";
import type { DB } from "../storage/db.js";
import { listRenders, publishedRender, removeRender, rendersInFolder } from "../storage/renders.js";
import type { RenderRecord } from "../types.js";
import { outputRoot } from "../util/paths.js";

const usesOfRender = new Map<number, number>();

export async function whileInUse<T>(renderId: number, work: () => Promise<T>): Promise<T> {
  usesOfRender.set(renderId, (usesOfRender.get(renderId) ?? 0) + 1);
  try {
    return await work();
  } finally {
    const usesLeft = (usesOfRender.get(renderId) ?? 1) - 1;
    if (usesLeft > 0) usesOfRender.set(renderId, usesLeft);
    else usesOfRender.delete(renderId);
  }
}

export interface StayingRender {
  render: RenderRecord;
  reason: unknown;
}

function refuseAnotherPlace(folder: string): void {
  const name = basename(folder);
  if (name === "" || folder !== join(outputRoot(), name)) {
    throw new Error("The folder doesn't lie directly in the output folder.");
  }
  const found = lstatSync(folder, { throwIfNoEntry: false });
  if (found && !found.isDirectory()) throw new Error("What lies there is not a folder.");
}

export function removeOldRenders(db: DB, postId: number): StayingRender[] {
  const published = publishedRender(db, postId);
  const old = listRenders(db, postId)
    .slice(1)
    .filter(({ id }) => id !== published?.id && !usesOfRender.has(id));
  const goes = new Set(old.map(({ id }) => id));

  const staying: StayingRender[] = [];
  for (const render of old) {
    try {
      refuseAnotherPlace(render.outputDir);
      if (rendersInFolder(db, render.outputDir).some(({ id }) => !goes.has(id))) {
        throw new Error("The folder is another render's too.");
      }
      rmSync(render.outputDir, { recursive: true, force: true });
      removeRender(db, render.id);
    } catch (reason) {
      staying.push({ render, reason });
    }
  }
  return staying;
}
