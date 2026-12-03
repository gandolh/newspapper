export interface CliConfig {
  env: Readonly<Record<string, string | undefined>>;
  workingDirectory: string;
}

export function readConfig(): CliConfig {
  return { env: process.env, workingDirectory: process.env.INIT_CWD ?? process.cwd() };
}
