/** URL prefix the API serves upload bytes under. */
export const UPLOADS_URL_PREFIX = "/uploads";

/** The only shape an upload reference may take, in markup or in a URL. */
export const REF_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,94}[a-z0-9])?$/;

export function isValidRef(ref: unknown): ref is string {
  return typeof ref === "string" && REF_PATTERN.test(ref);
}

/**
 * Accept `harbour-9f3a1c2b`, `/uploads/harbour-9f3a1c2b`, or the same with an
 * extension, and return the bare ref. Anything else — including an absolute
 * URL — is not a reference to an upload.
 */
export function parseUploadRef(src: unknown): string | null {
  if (typeof src !== "string") return null;
  let value = src.trim();
  if (!value) return null;
  if (value.startsWith(`${UPLOADS_URL_PREFIX}/`)) value = value.slice(UPLOADS_URL_PREFIX.length + 1);
  value = value.replace(/\.(jpg|jpeg|png|webp)$/i, "");
  return isValidRef(value) ? value : null;
}
