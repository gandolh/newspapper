import { lstatSync, rmSync } from "node:fs";
import { basename, join } from "node:path";
import type { DB } from "../storage/db.js";
import { listRenders, publishedRender, removeRender, rendersInFolder } from "../storage/renders.js";
import type { RenderRecord } from "../types.js";
import { outputRoot } from "../util/paths.js";

const usesOfRender = new Map<number, number>();
const goAfterUse = new Map<number, { folder: string; remove: () => void }>();
const foldersBeingMade = new Set<string>();

export async function whileInUse<T>(renderId: number, work: () => Promise<T>): Promise<T> {
  usesOfRender.set(renderId, (usesOfRender.get(renderId) ?? 0) + 1);
  try {
    return await work();
  } finally {
    const usesLeft = (usesOfRender.get(renderId) ?? 1) - 1;
    if (usesLeft > 0) usesOfRender.set(renderId, usesLeft);
    else {
      usesOfRender.delete(renderId);
      const goes = goAfterUse.get(renderId);
      goAfterUse.delete(renderId);
      goes?.remove();
    }
  }
}

export async function whileBeingMade<T>(make: (made: (folder: string) => void) => Promise<T>): Promise<T> {
  const folders: string[] = [];
  try {
    return await make((folder) => {
      folders.push(folder);
      foldersBeingMade.add(folder);
    });
  } finally {
    for (const folder of folders) foldersBeingMade.delete(folder);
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

function goesAfterUse(folder: string): boolean {
  return [...goAfterUse.values()].some((goes) => goes.folder === folder);
}

export function removeRenderFolder(db: DB, folder: string, goingRows: ReadonlySet<number> = new Set()): void {
  refuseAnotherPlace(folder);
  if (foldersBeingMade.has(folder)) throw new Error("A render that is running made the folder.");
  if (goesAfterUse(folder)) throw new Error("Publish or Export is using the folder.");
  if (rendersInFolder(db, folder).some(({ id }) => !goingRows.has(id))) {
    throw new Error("The folder is another render's too.");
  }
  rmSync(folder, { recursive: true, force: true });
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
      removeRenderFolder(db, render.outputDir, goes);
      removeRender(db, render.id);
    } catch (reason) {
      staying.push({ render, reason });
    }
  }
  return staying;
}

export function removeDeletedRenders(
  db: DB,
  renders: readonly RenderRecord[],
  onStaying: (staying: StayingRender) => void,
): void {
  const remove = (render: RenderRecord): void => {
    if (goesAfterUse(render.outputDir)) return;
    try {
      removeRenderFolder(db, render.outputDir);
    } catch (reason) {
      onStaying({ render, reason });
    }
  };
  const isUsed = ({ id }: RenderRecord): boolean => usesOfRender.has(id);
  for (const render of renders.filter(isUsed)) {
    goAfterUse.set(render.id, { folder: render.outputDir, remove: () => remove(render) });
  }
  for (const render of renders.filter((one) => !isUsed(one))) remove(render);
}
