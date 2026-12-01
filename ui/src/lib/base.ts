export function normalizeBase(raw: string | undefined): string {
  const trimmed = (raw ?? "").trim();
  if (trimmed === "" || trimmed === "/") return "/";
  const withLeading = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  return withLeading.endsWith("/") ? withLeading : `${withLeading}/`;
}

export function joinBase(base: string, path: string): string {
  const prefix = normalizeBase(base).slice(0, -1);
  const absolute = path.startsWith("/") ? path : `/${path}`;
  return `${prefix}${absolute}`;
}

export function stripPrefix(base: string, pathname: string): string {
  const normalized = normalizeBase(base);
  const prefix = normalized.slice(0, -1);
  if (prefix === "") return pathname === "" ? "/" : pathname;
  if (pathname === prefix) return "/";
  if (pathname.startsWith(normalized)) return pathname.slice(prefix.length) || "/";
  return pathname;
}

export const BASE = normalizeBase(import.meta.env.BASE_URL);

export function withBase(path: string): string {
  return joinBase(BASE, path);
}

export function stripBase(pathname: string): string {
  return stripPrefix(BASE, pathname);
}

export function safeNext(base: string, raw: string | null | undefined): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\")) return "/";
  const path = stripPrefix(base, raw);
  if (normalizeBase(base) !== "/" && path === raw) return "/";
  if (path === "/login" || path.startsWith("/login?") || path.startsWith("/login/")) return "/";
  return path;
}

export function nextFromSearch(search: string): string {
  return safeNext(BASE, new URLSearchParams(search).get("next"));
}
