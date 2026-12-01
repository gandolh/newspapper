export const SESSION_COOKIE = "newspapper_session";

export const AUTH_ROUTE_PREFIX = "/api/auth";

const CALLBACK_TAIL = `${AUTH_ROUTE_PREFIX}/ward/callback`;

export function trimBase(raw: string | undefined): string {
  const trimmed = (raw ?? "").trim().replace(/\/+$/, "");
  if (trimmed === "") return "";
  return trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
}

export interface AuthPaths {
  base: string;
  cookiePath: string;
  loginPath: string;
  settingsPath: string;
  afterSignInPath: string;
}

export function authPaths(env: Record<string, string | undefined>): AuthPaths {
  let base = trimBase(env["NEWSPAPPER_BASE"]);
  if (base === "" && env["NEWSPAPPER_BASE"] === undefined) {
    const callback = parseUrl(env["WARD_OIDC_REDIRECT_URI"])?.pathname;
    if (callback?.endsWith(CALLBACK_TAIL)) base = trimBase(callback.slice(0, -CALLBACK_TAIL.length));
  }
  return {
    base,
    cookiePath: base === "" ? "/" : base,
    loginPath: `${base}/login`,
    settingsPath: `${base}/settings`,
    afterSignInPath: `${base}/`,
  };
}

export function publicOrigin(env: Record<string, string | undefined>): string {
  const explicit = env["PUBLIC_ORIGIN"]?.trim().replace(/\/+$/, "");
  if (explicit) return explicit;
  return parseUrl(env["WARD_OIDC_REDIRECT_URI"])?.origin ?? "http://localhost:4321";
}

function parseUrl(value: string | undefined): URL | undefined {
  if (!value || !URL.canParse(value)) return undefined;
  return new URL(value);
}
