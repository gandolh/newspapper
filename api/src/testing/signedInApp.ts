import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, vi } from "vitest";
import { resetDb } from "../lib/db.js";
import { buildTestApp } from "./buildTestApp.js";
import { signInCookie } from "./ward.js";

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export interface InjectOpts {
  method: Method;
  url: string;
  payload?: string | object;
  headers?: Record<string, string>;
  cookies?: Record<string, string>;
}

export function useSignedInApp() {
  let tmpDir = "";
  let app: Awaited<ReturnType<typeof buildTestApp>> | undefined;
  let session: Record<string, string> = {};

  beforeAll(() => {
    tmpDir = mkdtempSync(join(tmpdir(), "newspapper-test-"));
    vi.stubEnv("NEWSPAPPER_DB_PATH", join(tmpDir, "test.db"));
  });

  afterAll(() => {
    resetDb();
    vi.unstubAllEnvs();
    rmSync(tmpDir, { recursive: true, force: true });
  });

  beforeEach(async () => {
    app = await buildTestApp();
    await app.ready();
    session = (await signInCookie()).cookies;
  });

  afterEach(async () => {
    await app?.close();
  });

  return {
    async inject(opts: InjectOpts) {
      if (app === undefined) throw new Error("useSignedInApp: inject outside a test");
      const { cookies, ...rest } = opts;
      return app.inject({ ...rest, cookies: { ...session, ...cookies } });
    },
  };
}
