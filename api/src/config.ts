import { READER_REFRESH_MINUTES_DEFAULT } from "@newspapper/core";
import { z } from "zod";
import { parseTrustedProxies, wardClientOptionsFromEnv, type WardClientOptions } from "../vendor/ward/ward-auth.js";
import { authPaths, publicOrigin, type AuthPaths } from "./plugins/auth/paths.js";

export interface Config {
  port: number;
  readerRefreshMinutes: number;
  trustedProxies: string[];
  auth: {
    paths: AuthPaths;
    publicOrigin: string;
    ward: WardClientOptions | undefined;
  };
}

export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConfigError";
  }
}

function unset(value: unknown): unknown {
  return typeof value === "string" && value.trim() === "" ? undefined : value;
}

const envSchema = z.object({
  PORT: z.preprocess(unset, z.coerce.number<string>().int().min(1).max(65535).default(3001)),
  READER_REFRESH_MINUTES: z.preprocess(unset, z.coerce.number<string>().min(0).default(READER_REFRESH_MINUTES_DEFAULT)),
});

function list(value: string): string[] {
  return value
    .split(",")
    .map((entry) => entry.trim())
    .filter((entry) => entry !== "");
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const problems: string[] = [];
  const parsed = envSchema.safeParse(env);
  if (!parsed.success) problems.push(z.prettifyError(parsed.error));

  const trustedProxies = list(env["AUTH_TRUSTED_PROXIES"] ?? "");
  try {
    parseTrustedProxies(trustedProxies);
  } catch (error) {
    problems.push(`✖ ${error instanceof Error ? error.message : String(error)}\n  → at AUTH_TRUSTED_PROXIES`);
  }

  let ward: WardClientOptions | undefined;
  try {
    ward = wardClientOptionsFromEnv(env);
  } catch (error) {
    problems.push(`✖ ${error instanceof Error ? error.message : String(error)}\n  → at WARD_OIDC_*`);
  }

  if (problems.length > 0 || parsed.data === undefined) throw new ConfigError(problems.join("\n"));
  return {
    port: parsed.data.PORT,
    readerRefreshMinutes: parsed.data.READER_REFRESH_MINUTES,
    trustedProxies,
    auth: { paths: authPaths(env), publicOrigin: publicOrigin(env), ward },
  };
}

export function loadSeedConfig(env: NodeJS.ProcessEnv = process.env) {
  return { SEED_USERNAME: env["SEED_USERNAME"], SEED_PASSWORD: env["SEED_PASSWORD"], SEED_ROLE: env["SEED_ROLE"] };
}

export function resolveDbPath(env: NodeJS.ProcessEnv = process.env): string | undefined {
  return env["NEWSPAPPER_DB_PATH"];
}
