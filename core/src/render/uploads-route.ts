import { readFileSync } from "node:fs";
import { extname } from "node:path";
import type { BrowserContext } from "playwright";

import type { DB } from "../storage/db.js";
import { findUploadByRef, parseUploadRef, uploadFiles } from "../uploads/index.js";

/** Requests routed to the local upload store. Matches any origin. */
export const UPLOADS_ROUTE_GLOB = "**/uploads/*";

const CONTENT_TYPES: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
};

/**
 * The on-disk file a render-page request URL refers to, or null.
 *
 * `parseUploadRef` is the same validator the API route uses, so a URL this
 * accepts is exactly a URL that route would have accepted — there is no second,
 * looser definition of "is this an upload" introduced here.
 */
export function localUploadFile(db: DB, url: string): string | null {
  let pathname: string;
  try {
    pathname = new URL(url).pathname;
  } catch {
    return null;
  }

  const ref = parseUploadRef(pathname);
  if (!ref) return null;

  const upload = findUploadByRef(db, ref);
  if (!upload) return null;

  return uploadFiles(upload).served;
}

/**
 * Serve `…/uploads/<ref>` to this browser context from disk.
 *
 * The permissive CORS header matches `installFontRoute`'s and is needed for the
 * same reason: `page.setContent` puts the document on an opaque origin, so
 * every subresource fetch is CORS-mode.
 */
export async function installUploadsRoute(ctx: BrowserContext, db: DB): Promise<void> {
  await ctx.route(UPLOADS_ROUTE_GLOB, async (route) => {
    const file = localUploadFile(db, route.request().url());
    if (!file) {
      await route.fallback();
      return;
    }

    await route.fulfill({
      status: 200,
      contentType: CONTENT_TYPES[extname(file).toLowerCase()] ?? "application/octet-stream",
      headers: { "access-control-allow-origin": "*" },
      body: readFileSync(file),
    });
  });
}
