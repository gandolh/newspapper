import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

export type ChildEnv = Readonly<Record<string, string | undefined>>;

export interface ChildOptions {
  cwd: string;
  env: ChildEnv;
}

export interface ChildResult {
  code: number;
  stdout: string;
  stderr: string;
  notFound: boolean;
}

export type ClaudeRunner = (args: readonly string[], stdin: string, options: ChildOptions) => Promise<ChildResult>;

export interface PrintOptions {
  systemPrompt: string;
  model?: string;
}

export type AuthState =
  | { state: "signed-in" }
  | { state: "signed-out" }
  | { state: "not-installed" }
  | { state: "unknown"; code: number; stderr: string };

export type PrintReply =
  | { ok: true; result: string; subtype?: string }
  | { ok: false; message: string; code: number; stderr: string; subtype?: string };

export const ISOLATION_FLAG = "--safe-mode";

function ignoreBrokenPipe(): void {}

export function processRunner(command: string): ClaudeRunner {
  return (args, stdin, options) =>
    new Promise((resolve) => {
      const stdout: Buffer[] = [];
      const stderr: Buffer[] = [];
      const finish = (code: number, notFound: boolean): void =>
        resolve({
          code,
          stdout: Buffer.concat(stdout).toString("utf8"),
          stderr: Buffer.concat(stderr).toString("utf8"),
          notFound,
        });
      const child = spawn(command, [...args], { cwd: options.cwd, env: options.env, stdio: "pipe" });
      child.stdout.on("data", (chunk: Buffer) => stdout.push(chunk));
      child.stderr.on("data", (chunk: Buffer) => stderr.push(chunk));
      child.stdin.on("error", ignoreBrokenPipe);
      child.on("error", (error: NodeJS.ErrnoException) => {
        if (error.code === "ENOENT") {
          finish(127, true);
          return;
        }
        stderr.push(Buffer.from(`${error.message}\n`));
        finish(1, false);
      });
      child.on("close", (code) => finish(code ?? 1, false));
      child.stdin.end(stdin);
    });
}

export async function inEmptyDirectory<T>(task: (dir: string) => Promise<T>): Promise<T> {
  const dir = await mkdtemp(join(tmpdir(), "claude-print-"));
  try {
    return await task(dir);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

export function subscriptionEnv(env: ChildEnv): ChildEnv {
  const { ANTHROPIC_API_KEY: _apiKey, ANTHROPIC_AUTH_TOKEN: _authToken, ...rest } = env;
  return rest;
}

export function printArgs(options: PrintOptions): string[] {
  return [
    "-p",
    "--output-format",
    "json",
    "--tools",
    "",
    "--no-session-persistence",
    "--strict-mcp-config",
    "--disable-slash-commands",
    ISOLATION_FLAG,
    "--system-prompt",
    options.systemPrompt,
    ...(options.model ? ["--model", options.model] : []),
  ];
}

export async function claudeAuth(runner: ClaudeRunner, env: ChildEnv): Promise<AuthState> {
  const result = await inEmptyDirectory((cwd) => runner(["auth", "status"], "", { cwd, env: subscriptionEnv(env) }));
  if (result.notFound) return { state: "not-installed" };
  if (result.code === 0) return { state: "signed-in" };
  if (result.code === 1) return { state: "signed-out" };
  return { state: "unknown", code: result.code, stderr: result.stderr };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function errorsText(errors: unknown): string | undefined {
  if (typeof errors === "string" && errors.trim()) return errors.trim();
  if (!Array.isArray(errors)) return undefined;
  const lines = errors.map((error) => (typeof error === "string" ? error : JSON.stringify(error)));
  return lines.length ? lines.join("\n") : undefined;
}

export function readPrintReply(child: ChildResult): PrintReply {
  const failure = (message: string, subtype?: string): PrintReply => ({
    ok: false,
    message,
    code: child.code,
    stderr: child.stderr,
    ...(subtype === undefined ? {} : { subtype }),
  });
  if (child.notFound) return failure("Claude Code is not installed.");

  let parsed: unknown;
  try {
    parsed = JSON.parse(child.stdout);
  } catch {
    return failure(child.stdout.trim() || "Claude Code printed nothing on stdout.");
  }
  if (!isRecord(parsed)) return failure(child.stdout.trim());

  const subtype = typeof parsed.subtype === "string" ? parsed.subtype : undefined;
  if (typeof parsed.result === "string" && parsed.is_error !== true) {
    return { ok: true, result: parsed.result, ...(subtype === undefined ? {} : { subtype }) };
  }
  const message =
    errorsText(parsed.errors) ??
    (typeof parsed.result === "string" && parsed.result.trim() ? parsed.result.trim() : undefined) ??
    "The reply carried no result.";
  return failure(message, subtype);
}

export async function claudePrint(
  request: string,
  options: PrintOptions,
  runner: ClaudeRunner,
  env: ChildEnv,
): Promise<PrintReply> {
  const child = await inEmptyDirectory((cwd) =>
    runner(printArgs(options), request, { cwd, env: subscriptionEnv(env) }),
  );
  return readPrintReply(child);
}
