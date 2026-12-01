import { buildApp, type BuildAppOptions } from "../app.js";
import { loadConfig } from "../config.js";

export interface TestAppOptions extends Omit<BuildAppOptions, "server"> {
  env?: NodeJS.ProcessEnv;
}

export async function buildTestApp({ env = {}, ...options }: TestAppOptions = {}) {
  return buildApp(loadConfig(env), { wardClient: null, ...options });
}
