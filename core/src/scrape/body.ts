import { decodeHTML } from "entities";
import { readCapped, safeFetch, type SafeFetchDeps } from "./safe-url.js";

/**
 * The article body behind a feed item's link, as plain text, or `''`.
 *
 * Never throws, so one bad item can't fail a whole search. The link is chosen
 * by whoever controls the feed, so it goes through `safeFetch`: public http(s)
 * addresses only, every redirect hop re-checked, the body capped. A refused URL
 * is just another `''`.
 */
export async function fetchBody(
  url: string,
  userAgent: string,
  timeoutMs: number,
  deps: SafeFetchDeps = {},
): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await safeFetch(
      url,
      {
        headers: { "User-Agent": userAgent, Accept: "text/html,application/xhtml+xml" },
        signal: controller.signal,
      },
      deps,
    );
    if (!res?.ok) return "";
    const ct = res.headers.get("content-type") ?? "";
    if (!ct.includes("html")) {
      await res.body?.cancel().catch(() => {});
      return "";
    }
    return stripHtml(await readCapped(res));
  } catch {
    return "";
  } finally {
    clearTimeout(timer);
  }
}

const RAW_TEXT = /^<(script|style|noscript)(?![\w-])/i;
const MARKUP_START = /[a-z/!?]/i;

function endOfMarkup(html: string, start: number, unclosed: Set<string>): number | null {
  if (html.startsWith("<!--", start) && !unclosed.has("-->")) {
    const end = html.indexOf("-->", start + 4);
    if (end >= 0) return end + 3;
    unclosed.add("-->");
  }
  if (!MARKUP_START.test(html.charAt(start + 1)) || unclosed.has(">")) return null;
  const gt = html.indexOf(">", start + 2);
  if (gt < 0) {
    unclosed.add(">");
    return null;
  }
  const name = RAW_TEXT.exec(html.slice(start, start + 10))?.[1]?.toLowerCase();
  if (name !== undefined && !unclosed.has(name)) {
    const closing = new RegExp(`</${name}\\s*>`, "gi");
    closing.lastIndex = gt + 1;
    if (closing.test(html)) return closing.lastIndex;
    unclosed.add(name);
  }
  return gt + 1;
}

function withoutMarkup(html: string): string {
  const parts: string[] = [];
  const unclosed = new Set<string>();
  let kept = 0;
  let start = html.indexOf("<");
  while (start >= 0) {
    const end = endOfMarkup(html, start, unclosed);
    if (end !== null) {
      parts.push(html.slice(kept, start), " ");
      kept = end;
    }
    start = html.indexOf("<", end ?? start + 1);
  }
  parts.push(html.slice(kept));
  return parts.join("");
}

export function stripHtml(html: string): string {
  return decodeHTML(withoutMarkup(html)).replace(/\s+/g, " ").trim();
}
