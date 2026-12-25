import type { FastifyPluginAsync } from "fastify";
import fp from "fastify-plugin";

import {
  createAccounts,
  createSqliteStore,
  createWardClient,
  sameOrigin,
  seedUsers,
  wardAuth,
  type Accounts,
  type WardClient,
  type WardClientOptions,
} from "../../../vendor/ward/ward-auth.js";
import type { DB } from "@newspapper/core";
import { withoutQuery } from "../../lib/log.js";
import { AUTH_ROUTE_PREFIX, SESSION_COOKIE, type AuthPaths } from "./paths.js";
import { isGuardedPath } from "./guard.js";

export function createAppAccounts(db: DB): Accounts {
  return createAccounts({ store: createSqliteStore(db) });
}

export async function wardClientFrom(options: WardClientOptions | undefined): Promise<WardClient | undefined> {
  return options === undefined ? undefined : createWardClient(options);
}

export interface AuthOptions {
  accounts: Accounts;
  wardClient?: WardClient | undefined;
  paths: AuthPaths;
  publicOrigin: string;
  trustedProxies: string[];
}

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

const registerAuth: FastifyPluginAsync<AuthOptions> = async (
  fastify,
  { accounts, wardClient, paths, publicOrigin, trustedProxies },
) => {
  await fastify.register(wardAuth, {
    accounts,
    cookieName: SESSION_COOKIE,
    cookiePath: paths.cookiePath,
    publicOrigin,
    trustedProxies,
    routePrefix: AUTH_ROUTE_PREFIX,
    isPublic: (_request, path) => !isGuardedPath(path),
    ...(wardClient && {
      ward: {
        client: wardClient,
        loginPath: paths.loginPath,
        settingsPath: paths.settingsPath,
        afterSignInPath: paths.afterSignInPath,
      },
    }),
  });

  fastify.addHook("onRequest", async (request, reply) => {
    if (SAFE_METHODS.has(request.method) || request.url.startsWith(AUTH_ROUTE_PREFIX)) return;
    if (sameOrigin(request, publicOrigin)) return;
    request.log.warn({ method: request.method, url: withoutQuery(request.url) }, "refused a write from another origin");
    return reply.status(403).send({ error: "newspapper only accepts changes from its own pages." });
  });
};

export const auth = fp(registerAuth, { name: "auth" });

export interface SeedEnv {
  SEED_USERNAME?: string;
  SEED_PASSWORD?: string;
  SEED_ROLE?: string;
}

export async function seedFromEnv(accounts: Accounts, env: SeedEnv) {
  const username = env.SEED_USERNAME?.trim();
  const password = env.SEED_PASSWORD;
  if (!username || !password) {
    throw new Error("SEED_USERNAME and SEED_PASSWORD must both be set in the environment.");
  }
  const role = env.SEED_ROLE?.trim() || "editor";
  return seedUsers(accounts, [{ username, password, role }]);
}
