import { existsSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { describe, expect, it } from "vitest";
import {
  ISOLATION_FLAG,
  claudeAuth,
  claudePrint,
  inEmptyDirectory,
  printArgs,
  processRunner,
  readPrintReply,
  subscriptionEnv,
  type ChildResult,
  type ClaudeRunner,
} from "./index.js";

const ECHO = `
let input = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => (input += chunk));
process.stdin.on("end", () => {
  process.stdout.write(JSON.stringify({ input, argv: process.argv.slice(1), cwd: process.cwd() }));
  process.stderr.write("to stderr");
  process.exitCode = 4;
});
`;

function child(stdout: string, code = 0): ChildResult {
  return { code, stdout, stderr: "", notFound: false };
}

describe("processRunner", () => {
  it("writes stdin, keeps an empty argument as its own element, runs in the cwd and reports the exit code", async () => {
    const run = processRunner(process.execPath);
    await inEmptyDirectory(async (dir) => {
      const result = await run(["-e", ECHO, "--", "--tools", "", "last"], "the request\nline two", {
        cwd: dir,
        env: {},
      });
      const echoed = JSON.parse(result.stdout) as { input: string; argv: string[]; cwd: string };
      expect(echoed.input).toBe("the request\nline two");
      expect(echoed.argv).toEqual(["--tools", "", "last"]);
      expect(echoed.cwd).toBe(dir);
      expect(result).toMatchObject({ code: 4, stderr: "to stderr", notFound: false });
    });
  });

  it("reports a command that is not on the PATH", async () => {
    const run = processRunner("newspapper-no-such-command-x9");
    const result = await run(["-p"], "hello", { cwd: tmpdir(), env: { PATH: "/nonexistent" } });
    expect(result.notFound).toBe(true);
  });

  it("survives a child that exits before it reads stdin", async () => {
    const run = processRunner(process.execPath);
    const result = await run(["-e", "process.exit(3)"], "x".repeat(4 * 1024 * 1024), { cwd: tmpdir(), env: {} });
    expect(result).toMatchObject({ code: 3, notFound: false });
  });
});

describe("inEmptyDirectory", () => {
  it("hands the task an empty directory and removes it afterwards", async () => {
    let seen = "";
    await inEmptyDirectory(async (dir) => {
      seen = dir;
      expect(readdirSync(dir)).toEqual([]);
    });
    expect(seen).not.toBe("");
    expect(existsSync(seen)).toBe(false);
  });
});

describe("subscriptionEnv", () => {
  it("drops the two key variables and keeps the rest", () => {
    const env = subscriptionEnv({
      PATH: "/usr/bin",
      HOME: "/home/someone",
      ANTHROPIC_API_KEY: "not-a-real-key",
      ANTHROPIC_AUTH_TOKEN: "not-a-real-token",
    });
    expect(env).toEqual({ PATH: "/usr/bin", HOME: "/home/someone" });
  });
});

describe("printArgs", () => {
  it("turns every tool off, persists nothing, isolates the call and passes the system prompt", () => {
    const args = printArgs({ systemPrompt: "the prompt" });
    expect(args.slice(0, 3)).toEqual(["-p", "--output-format", "json"]);
    expect(args[args.indexOf("--tools") + 1]).toBe("");
    expect(args).toContain("--no-session-persistence");
    expect(args).toContain("--strict-mcp-config");
    expect(args).toContain("--disable-slash-commands");
    expect(args).toContain(ISOLATION_FLAG);
    expect(args[args.indexOf("--system-prompt") + 1]).toBe("the prompt");
    expect(args).not.toContain("--bare");
    expect(args).not.toContain("--model");
  });

  it("adds --model only when one is given", () => {
    const args = printArgs({ systemPrompt: "p", model: "sonnet" });
    expect(args.slice(-2)).toEqual(["--model", "sonnet"]);
  });
});

describe("claudeAuth", () => {
  const runnerExiting =
    (result: Partial<ChildResult>): ClaudeRunner =>
    async () => ({ code: 0, stdout: "", stderr: "", notFound: false, ...result });

  it("maps exit 0, exit 1 and a missing command", async () => {
    expect(await claudeAuth(runnerExiting({ code: 0 }), {})).toEqual({ state: "signed-in" });
    expect(await claudeAuth(runnerExiting({ code: 1 }), {})).toEqual({ state: "signed-out" });
    expect(await claudeAuth(runnerExiting({ code: 127, notFound: true }), {})).toEqual({ state: "not-installed" });
    expect(await claudeAuth(runnerExiting({ code: 9, stderr: "boom" }), {})).toEqual({
      state: "unknown",
      code: 9,
      stderr: "boom",
    });
  });
});

describe("readPrintReply", () => {
  it("takes a string result that is not an error as the answer", () => {
    expect(readPrintReply(child(JSON.stringify({ subtype: "success", is_error: false, result: "doc" })))).toEqual({
      ok: true,
      result: "doc",
      subtype: "success",
    });
    expect(readPrintReply(child(JSON.stringify({ result: "doc" })))).toEqual({ ok: true, result: "doc" });
  });

  it("refuses is_error, a missing result and stdout that is not JSON", () => {
    const failed = readPrintReply(child(JSON.stringify({ is_error: true, result: "Usage limit reached" }), 1));
    expect(failed).toMatchObject({ ok: false, message: "Usage limit reached", code: 1 });
    const errors = readPrintReply(
      child(JSON.stringify({ subtype: "error_max_turns", is_error: true, errors: ["one", "two"] }), 1),
    );
    expect(errors).toMatchObject({ ok: false, message: "one\ntwo", subtype: "error_max_turns" });
    expect(readPrintReply(child(JSON.stringify({ session_id: "x" })))).toMatchObject({ ok: false });
    expect(readPrintReply(child("Not logged in", 1))).toMatchObject({ ok: false, message: "Not logged in" });
  });
});

describe("claudePrint", () => {
  it("runs the call in a fresh temporary directory with the keys removed from the environment", async () => {
    const seen: { args: readonly string[]; stdin: string; cwd: string; env: Record<string, string | undefined> }[] = [];
    const runner: ClaudeRunner = async (args, stdin, options) => {
      seen.push({ args, stdin, cwd: options.cwd, env: { ...options.env } });
      expect(readdirSync(options.cwd)).toEqual([]);
      return child(JSON.stringify({ result: "ok" }));
    };
    const reply = await claudePrint("request", { systemPrompt: "p" }, runner, {
      PATH: "/usr/bin",
      ANTHROPIC_API_KEY: "not-a-real-key",
    });
    expect(reply).toEqual({ ok: true, result: "ok" });
    expect(seen).toHaveLength(1);
    expect(seen[0]!.stdin).toBe("request");
    expect(seen[0]!.cwd.startsWith(tmpdir())).toBe(true);
    expect(existsSync(seen[0]!.cwd)).toBe(false);
    expect(seen[0]!.env).toEqual({ PATH: "/usr/bin" });
  });
});
