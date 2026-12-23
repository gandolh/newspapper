import { createHash } from "node:crypto";
import type { DB } from "./db.js";
import type { Post, RenderRecord } from "../types.js";

interface RenderDbRow {
  id: number;
  post_id: number;
  output_dir: string;
  slide_count: number;
  optimized: number;
  created_at: string;
  source_hash: string | null;
}

interface LatestRenderDbRow extends RenderDbRow {
  theme: string;
  markup: string;
}

export interface LatestRender extends RenderRecord {
  current: boolean;
}

export function sourceHash({ theme, markup }: Pick<Post, "theme" | "markup">): string {
  return createHash("sha256").update(`${theme}\n${markup}`).digest("hex");
}

function rowToRender(r: RenderDbRow): RenderRecord {
  return {
    id: r.id,
    postId: r.post_id,
    outputDir: r.output_dir,
    slideCount: r.slide_count,
    optimized: r.optimized !== 0,
    sourceHash: r.source_hash,
    createdAt: r.created_at,
  };
}

function rowToLatestRender(r: LatestRenderDbRow): LatestRender {
  return { ...rowToRender(r), current: r.source_hash === sourceHash(r) };
}

export interface NewRender {
  postId: number;
  outputDir: string;
  slideCount?: number;
  optimized?: boolean;
  sourceHash?: string;
}

export function recordRender(db: DB, input: NewRender): RenderRecord {
  const now = new Date().toISOString();
  const row = {
    post_id: input.postId,
    output_dir: input.outputDir,
    slide_count: input.slideCount ?? 0,
    optimized: input.optimized ? 1 : 0,
    created_at: now,
    source_hash: input.sourceHash ?? null,
  };
  const r = db
    .prepare(
      `INSERT INTO renders (post_id, output_dir, slide_count, optimized, created_at, source_hash)
       VALUES (@post_id, @output_dir, @slide_count, @optimized, @created_at, @source_hash)`,
    )
    .run(row);
  return rowToRender({ ...row, id: Number(r.lastInsertRowid) });
}

/** The render a post's export and thumbnail should read from. */
export function latestRender(db: DB, postId: number): LatestRender | undefined {
  const row = db
    .prepare(
      `SELECT r.*, p.theme, p.markup FROM renders r JOIN posts p ON p.id = r.post_id
       WHERE r.post_id = ? ORDER BY r.id DESC LIMIT 1`,
    )
    .get(postId) as LatestRenderDbRow | undefined;
  return row ? rowToLatestRender(row) : undefined;
}

/**
 * The newest render of every post that has one, in one query. The post library
 * used to list up to 500 posts (with their markup and per-post keyword lookups)
 * only to ask `latestRender` once per post: ~2N statements.
 */
export function latestRenders(db: DB): LatestRender[] {
  const rows = db
    .prepare(
      `SELECT r.*, p.theme, p.markup FROM renders r JOIN posts p ON p.id = r.post_id
       WHERE r.id = (SELECT MAX(r2.id) FROM renders r2 WHERE r2.post_id = r.post_id)
       ORDER BY r.post_id`,
    )
    .all() as LatestRenderDbRow[];
  return rows.map(rowToLatestRender);
}

export function listRenders(db: DB, postId: number): RenderRecord[] {
  const rows = db.prepare("SELECT * FROM renders WHERE post_id = ? ORDER BY id DESC").all(postId) as RenderDbRow[];
  return rows.map(rowToRender);
}

export function publishedRender(db: DB, postId: number): RenderRecord | undefined {
  const row = db
    .prepare(
      `SELECT r.* FROM renders r JOIN posts p ON p.id = r.post_id
       WHERE r.post_id = ? AND p.status = 'published' AND r.optimized = 1
       ORDER BY (r.created_at <= p.published_at) DESC, r.id DESC LIMIT 1`,
    )
    .get(postId) as RenderDbRow | undefined;
  return row ? rowToRender(row) : undefined;
}

export function rendersInFolder(db: DB, outputDir: string): RenderRecord[] {
  const rows = db.prepare("SELECT * FROM renders WHERE output_dir = ?").all(outputDir) as RenderDbRow[];
  return rows.map(rowToRender);
}

export function findRender(db: DB, id: number): RenderRecord | undefined {
  const row = db.prepare("SELECT * FROM renders WHERE id = ?").get(id) as RenderDbRow | undefined;
  return row ? rowToRender(row) : undefined;
}

/** Flag a render as having been through the publish-time optimization pass. */
export function markRenderOptimized(db: DB, id: number): RenderRecord | undefined {
  const r = db.prepare("UPDATE renders SET optimized = 1 WHERE id = ?").run(id);
  if (r.changes === 0) return undefined;
  return findRender(db, id);
}

/** Deletes the row only — the caller owns the output directory on disk. */
export function removeRender(db: DB, id: number): RenderRecord | undefined {
  const existing = findRender(db, id);
  if (!existing) return undefined;
  db.prepare("DELETE FROM renders WHERE id = ?").run(id);
  return existing;
}
