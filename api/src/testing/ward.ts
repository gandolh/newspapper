import { generateKeyPairSync } from "node:crypto";

import { db } from "../lib/db.js";
import { createAppAccounts } from "../plugins/auth/index.js";
import { createWardClient, type Accounts, type WardClient } from "../../vendor/ward/ward-auth.js";
import { SESSION_COOKIE } from "../plugins/auth/paths.js";

export const TEST_ISSUER = "http://localhost:8792/ward-api/oidc";
export const TEST_REDIRECT = "http://localhost:4321/newspapper/api/auth/ward/callback";

let counter = 0;

export function testAccounts(): Accounts {
  return createAppAccounts(db());
}

export async function signInCookie(options: { username?: string; role?: string; password?: string | null } = {}) {
  counter += 1;
  const accounts = testAccounts();
  const user = await accounts.createUser({
    username: options.username ?? `tester${counter}`,
    password: options.password === undefined ? "a long enough password" : options.password,
    role: options.role ?? "editor",
  });
  const { token } = await accounts.startSession(user.id);
  return { cookies: { [SESSION_COOKIE]: token }, token, user };
}

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

export type SessionStatusAnswer = "active" | "ended" | "down" | "refused";

export interface FakeWard {
  client: WardClient;
  setStatus(answer: SessionStatusAnswer): void;
  advance(ms: number): void;
  calls: string[];
}

export async function createFakeWard(): Promise<FakeWard> {
  const { privateKey } = generateKeyPairSync("ed25519");
  const jwk = privateKey.export({ format: "jwk" }) as Record<string, string>;
  const clientKey = Buffer.from(
    JSON.stringify({ kty: "OKP", crv: "Ed25519", x: jwk["x"], d: jwk["d"], kid: "k1", use: "sig" }),
  ).toString("base64url");

  let status: SessionStatusAnswer = "active";
  let clock = 1_000_000;
  const calls: string[] = [];

  const fake = async (input: string | URL | Request): Promise<Response> => {
    const url = String(input instanceof Request ? input.url : input);
    calls.push(url);
    if (url.endsWith("/.well-known/openid-configuration")) {
      return json(200, {
        issuer: TEST_ISSUER,
        authorization_endpoint: `${TEST_ISSUER}/auth`,
        token_endpoint: `${TEST_ISSUER}/token`,
        jwks_uri: `${TEST_ISSUER}/jwks`,
        end_session_endpoint: `${TEST_ISSUER}/session/end`,
        id_token_signing_alg_values_supported: ["EdDSA"],
      });
    }
    if (url.endsWith("/session-status")) {
      if (status === "down") throw new TypeError("fetch failed");
      if (status === "refused") return json(401, { error: "invalid_client" });
      return json(200, status === "active" ? { active: true, role: "editor" } : { active: false });
    }
    return json(404, { error: "not_found" });
  };

  const client = await createWardClient({
    issuer: TEST_ISSUER,
    clientId: "newspapper",
    clientKey,
    redirectUri: TEST_REDIRECT,
    fetch: fake,
    now: () => clock,
  });

  return {
    client,
    calls,
    setStatus: (answer) => {
      status = answer;
    },
    advance: (ms) => {
      clock += ms;
    },
  };
}
