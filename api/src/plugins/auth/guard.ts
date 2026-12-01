export const GUARDED_PREFIXES = ["/api/", "/output/", "/uploads/"] as const;

export const PUBLIC_PATHS: ReadonlySet<string> = new Set(["/api/health"]);

export function pathOf(url: string): string {
  return url.split("?")[0] ?? "";
}

export function isGuardedPath(url: string): boolean {
  const path = pathOf(url);
  if (PUBLIC_PATHS.has(path)) return false;
  return GUARDED_PREFIXES.some((prefix) => path.startsWith(prefix));
}

export function requiresSession(rawUrl: string, matchedRoute: string | undefined): boolean {
  if (matchedRoute !== undefined && isGuardedPath(matchedRoute)) return true;
  if (matchedRoute !== undefined && PUBLIC_PATHS.has(matchedRoute)) return false;
  return isGuardedPath(rawUrl);
}
