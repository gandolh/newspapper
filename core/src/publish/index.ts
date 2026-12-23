import { existsSync } from "node:fs";
import { whileInUse } from "../render/old-renders.js";
import {
  findPost,
  findRender,
  latestRender,
  markRenderOptimized,
  setPostStatus,
  sourceHash,
} from "../storage/index.js";
import type { DB } from "../storage/index.js";
import type { Post, RenderRecord } from "../types.js";
import { optimizeOutputDir, PUBLISH_JPEG_QUALITY, writeSlides } from "./optimize.js";

export { optimizeOutputDir, slideFilesIn, writeSlides, PUBLISH_JPEG_QUALITY } from "./optimize.js";
export type { SmallerSlide } from "./optimize.js";

/**
 * The render's output directory is gone (manual cleanup, disk pruning). Its own
 * class so the route can answer a clean 404 without echoing a filesystem path,
 * the way the export route already does for the same case.
 */
export class OutputDirMissingError extends Error {
  constructor() {
    super("Output directory no longer exists");
    this.name = "OutputDirMissingError";
  }
}

export class StaleRenderError extends Error {
  constructor() {
    super("The text changed after the last render. Render it again, then publish.");
    this.name = "StaleRenderError";
  }
}

export interface PublishResult {
  post: Post;
  render: RenderRecord;
  /** Slides re-encoded by this call. 0 means the render was already optimized. */
  reencoded: number;
}

function existingPost(db: DB, postId: number): Post {
  const post = findPost(db, postId);
  if (!post) {
    throw new Error(`Post ${postId} not found`);
  }
  return post;
}

function refuseAnOlderText(render: RenderRecord, post: Post): void {
  if (render.sourceHash !== sourceHash(post)) {
    throw new StaleRenderError();
  }
}

/**
 * Mark a post published. The first time this runs for a given render it
 * re-encodes the rendered JPEGs down to publish quality and flags the render
 * `optimized`; every call after that is a no-op re-encode (idempotent) so a
 * repeat publish never degrades the image further.
 */
export async function publishPost(db: DB, postId: number): Promise<PublishResult> {
  const post = existingPost(db, postId);

  const render = latestRender(db, postId);
  if (!render) {
    throw new Error(`Post ${postId} has not been rendered yet`);
  }

  if (!existsSync(render.outputDir)) {
    throw new OutputDirMissingError();
  }

  refuseAnOlderText(render, post);

  return whileInUse(render.id, () => publishRender(db, postId, render));
}

async function publishRender(db: DB, postId: number, render: RenderRecord): Promise<PublishResult> {
  let reencoded = 0;
  let finalRender: RenderRecord = render;
  if (!render.optimized) {
    const smaller = await optimizeOutputDir(render.outputDir, PUBLISH_JPEG_QUALITY);
    const current = findRender(db, render.id);
    if (current && !current.optimized) {
      writeSlides(smaller);
      reencoded = smaller.length;
      finalRender = markRenderOptimized(db, render.id) ?? render;
    } else {
      finalRender = current ?? render;
    }
  }

  const publishing = existingPost(db, postId);
  refuseAnOlderText(render, publishing);
  const publishedPost = setPostStatus(db, postId, "published") ?? publishing;
  return { post: publishedPost, render: finalRender, reencoded };
}
