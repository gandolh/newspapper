import createDOMPurify, { type DOMPurify, type WindowLike } from "dompurify";

export const ALLOWED_TAGS: readonly string[] = [
  "p",
  "br",
  "hr",
  "b",
  "strong",
  "i",
  "em",
  "u",
  "s",
  "del",
  "ins",
  "mark",
  "small",
  "sub",
  "sup",
  "cite",
  "q",
  "abbr",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "ul",
  "ol",
  "li",
  "dl",
  "dt",
  "dd",
  "blockquote",
  "pre",
  "code",
  "kbd",
  "samp",
  "figure",
  "figcaption",
  "img",
  "a",
];

const ATTRIBUTES_BY_TAG: Readonly<Record<string, readonly string[]>> = {
  a: ["href"],
  img: ["src", "alt"],
};

const URL_ATTRIBUTES = new Set(["href", "src"]);

const HTTP_URL = /^https?:\/\//i;

export function safeHttpUrl(raw: string): string | null {
  const value = raw.trim();
  const absolute = value.startsWith("//") ? `https:${value}` : value;
  return HTTP_URL.test(absolute) ? absolute : null;
}

function configure(purify: DOMPurify): DOMPurify {
  purify.addHook("uponSanitizeAttribute", (node, event) => {
    const allowed = ATTRIBUTES_BY_TAG[node.nodeName.toLowerCase()] ?? [];
    if (!allowed.includes(event.attrName)) {
      event.keepAttr = false;
      return;
    }
    if (URL_ATTRIBUTES.has(event.attrName)) {
      const url = safeHttpUrl(event.attrValue);
      if (url === null) event.keepAttr = false;
      else event.attrValue = url;
    }
  });

  purify.addHook("afterSanitizeAttributes", (node) => {
    const tag = node.nodeName.toLowerCase();
    if (tag === "a") {
      const href = node.getAttribute("href");
      if (href === null) return;
      if (safeHttpUrl(href) === null) {
        node.removeAttribute("href");
        return;
      }
      node.setAttribute("target", "_blank");
      node.setAttribute("rel", "noopener noreferrer");
    } else if (tag === "img") {
      const src = node.getAttribute("src");
      if (src === null || safeHttpUrl(src) === null) {
        node.remove();
        return;
      }
      node.setAttribute("loading", "lazy");
      node.setAttribute("referrerpolicy", "no-referrer");
    }
  });

  return purify;
}

const CONFIG = {
  ALLOWED_TAGS: [...ALLOWED_TAGS],
  ALLOWED_ATTR: ["href", "src", "alt"],
  ALLOWED_URI_REGEXP: HTTP_URL,
  ALLOW_DATA_ATTR: false,
  ALLOW_ARIA_ATTR: false,
  ALLOW_UNKNOWN_PROTOCOLS: false,
  KEEP_CONTENT: true,
  RETURN_DOM: false,
  RETURN_DOM_FRAGMENT: false,
};

export function createItemSanitizer(win: WindowLike | undefined): {
  isSupported: boolean;
  sanitize: (html: string) => string | null;
} {
  const purify = win ? createDOMPurify(win) : null;
  // An unsupported instance is returned before DOMPurify defines its methods
  // (no `addHook`), and its `sanitize` would hand the input straight back.
  if (!purify?.isSupported) return { isSupported: false, sanitize: () => null };
  configure(purify);
  return { isSupported: true, sanitize: (html) => purify.sanitize(html, CONFIG) };
}

let shared: ReturnType<typeof createItemSanitizer> | null = null;

export function sanitizeItemHtml(html: string): string | null {
  shared ??= createItemSanitizer(typeof window === "undefined" ? undefined : window);
  return shared.sanitize(html);
}

export function textParagraphs(text: string): string[] {
  return text
    .split(/\n\s*\n|\r\n\s*\r\n/)
    .map((p) => p.replace(/\s+/g, " ").trim())
    .filter(Boolean);
}
