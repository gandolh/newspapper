import { existsSync, readFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { WZD_SAMPLES, format, parse } from "@newspapper/core/wizard";
import type { ChildOptions, ChildResult, ClaudeRunner } from "./claude-print/index.js";
import {
  DEFAULT_TRIES,
  MAX_DRAFT_BYTES,
  generate,
  parseArguments,
  slugOf,
  unfence,
  writeNewFile,
  type GenerateDeps,
  type GenerateRequest,
} from "./generate.js";

const DRAFTS = "/drafts-under-test";
const VALID = WZD_SAMPLES.find((sample) => sample.name === "badly formatted but valid")?.source ?? "";
const UNKNOWN_COMPONENT = `<head>
  <title>Night trams</title>
</head>

<body>
  <Slide>
    <Banner>Trams all night</Banner>
  </Slide>
</body>
`;
const LINT_ERROR_POST = `<head>
  <title>Still broken</title>
</head>

<body>
  <Slide>
    <Heading size="huge">Too big</Heading>
  </Slide>
</body>
`;

interface Call {
  args: readonly string[];
  stdin: string;
  options: ChildOptions;
}

function answer(result: string): string {
  return JSON.stringify({ type: "result", subtype: "success", is_error: false, result, session_id: "s" });
}

function fakeClaude(replies: string[], auth: Partial<ChildResult> = {}) {
  const calls: Call[] = [];
  const runner: ClaudeRunner = async (args, stdin, options) => {
    calls.push({ args, stdin, options });
    if (args[0] === "auth") return { code: 0, stdout: "", stderr: "", notFound: false, ...auth };
    const stdout = replies.shift();
    if (stdout === undefined) throw new Error("The fake runner got more calls than it has replies.");
    return { code: 0, stdout, stderr: "", notFound: false };
  };
  return { runner, calls, printCalls: () => calls.filter((call) => call.args[0] === "-p") };
}

function harness(
  replies: string[],
  options: { auth?: Partial<ChildResult>; existing?: string[]; env?: GenerateDeps["env"] } = {},
) {
  const claude = fakeClaude(replies, options.auth);
  const files = new Map<string, string>((options.existing ?? []).map((path) => [path, "old"]));
  const printed: string[] = [];
  const warned: string[] = [];
  const deps: GenerateDeps = {
    runner: claude.runner,
    env: options.env ?? { PATH: "/usr/bin" },
    now: () => new Date(2026, 11, 3, 9, 30),
    writeNew: async (path, text) => {
      if (files.has(path)) return false;
      files.set(path, text);
      return true;
    },
    draftsDir: DRAFTS,
    print: (line) => printed.push(line),
    warn: (line) => warned.push(line),
  };
  return { ...claude, files, printed, warned, deps };
}

const request: GenerateRequest = { topic: "Sample City's trams will run all night", tries: DEFAULT_TRIES };

describe("generate", () => {
  it("writes one formatted file after one valid reply", async () => {
    const run = harness([answer(VALID)]);
    expect(await generate(request, run.deps)).toBe(0);
    expect(run.printCalls()).toHaveLength(1);
    expect([...run.files.keys()]).toEqual([join(DRAFTS, "2026-12-03-messy.wzd")]);
    expect(run.files.get(join(DRAFTS, "2026-12-03-messy.wzd"))).toBe(format(VALID));
    expect(run.printed).toEqual([join(DRAFTS, "2026-12-03-messy.wzd"), "Import it from Posts with Import .wzd."]);
  });

  it("asks again with the first document and its findings after an invalid reply", async () => {
    const run = harness([answer(UNKNOWN_COMPONENT), answer(VALID)]);
    expect(await generate(request, run.deps)).toBe(0);
    const [first, second] = run.printCalls();
    expect(run.printCalls()).toHaveLength(2);
    expect(second!.stdin.startsWith(first!.stdin)).toBe(true);
    expect(second!.stdin).toContain(UNKNOWN_COMPONENT.trimEnd());
    expect(second!.stdin).toContain("7:6 unknown-component Unknown component <Banner>.");
    expect(run.files.size).toBe(1);
  });

  it("takes the document out of a surrounding code fence", async () => {
    const run = harness([answer("```wzd\n" + VALID + "\n```\n")]);
    expect(await generate(request, run.deps)).toBe(0);
    expect(run.files.get(join(DRAFTS, "2026-12-03-messy.wzd"))).toBe(format(VALID));
  });

  it("stops with exit 3 after one call when the reply is an error", async () => {
    const run = harness([JSON.stringify({ subtype: "success", is_error: true, result: "You've hit your limit" })]);
    expect(await generate(request, run.deps)).toBe(3);
    expect(run.printCalls()).toHaveLength(1);
    expect(run.files.size).toBe(0);
    expect(run.warned.join("\n")).toContain("You've hit your limit");
  });

  it("stops with exit 3 when stdout is not JSON", async () => {
    const run = harness(["Error: something broke"]);
    expect(await generate(request, run.deps)).toBe(3);
    expect(run.printCalls()).toHaveLength(1);
  });

  it("counts a string result with no subtype or is_error field as an answer", async () => {
    const run = harness([JSON.stringify({ result: VALID })]);
    expect(await generate(request, run.deps)).toBe(0);
    expect(run.files.size).toBe(1);
  });

  it("exits 2 with its message when claude is missing, and makes no call", async () => {
    const run = harness([], { auth: { code: 127, notFound: true } });
    expect(await generate(request, run.deps)).toBe(2);
    expect(run.warned).toEqual(["Claude Code is not installed."]);
    expect(run.printCalls()).toHaveLength(0);
  });

  it("exits 2 asking for a sign-in when claude auth status exits 1", async () => {
    const run = harness([], { auth: { code: 1 } });
    expect(await generate(request, run.deps)).toBe(2);
    expect(run.warned).toEqual(["Sign in to Claude Code first: run claude and log in with your subscription."]);
  });

  it("removes the API key variables from every child's environment", async () => {
    const run = harness([answer(VALID)], {
      env: { PATH: "/usr/bin", HOME: "/home/x", ANTHROPIC_API_KEY: "not-a-real-key", ANTHROPIC_AUTH_TOKEN: "nope" },
    });
    expect(await generate(request, run.deps)).toBe(0);
    expect(run.calls).toHaveLength(2);
    for (const call of run.calls) {
      expect(call.options.env).toEqual({ PATH: "/usr/bin", HOME: "/home/x" });
      expect(call.options.env).not.toHaveProperty("ANTHROPIC_API_KEY");
      expect(call.options.env).not.toHaveProperty("ANTHROPIC_AUTH_TOKEN");
    }
  });

  it("runs each child in a removed temporary directory", async () => {
    const run = harness([answer(VALID)]);
    await generate(request, run.deps);
    for (const call of run.calls) {
      expect(call.options.cwd.startsWith(tmpdir())).toBe(true);
      expect(existsSync(call.options.cwd)).toBe(false);
    }
  });

  it("checks auth first, then calls claude -p with every tool off and no session saved, never --bare", async () => {
    const run = harness([answer(VALID)]);
    await generate({ ...request, model: "sonnet" }, run.deps);
    expect(run.calls[0]!.args).toEqual(["auth", "status"]);
    const args = run.printCalls()[0]!.args;
    expect(args[0]).toBe("-p");
    expect(args[args.indexOf("--tools") + 1]).toBe("");
    expect(args).toContain("--no-session-persistence");
    expect(args).not.toContain("--bare");
    expect(args.slice(-2)).toEqual(["--model", "sonnet"]);
  });

  it("gives an existing file a -2 name, and never overwrites it", async () => {
    const taken = join(DRAFTS, "2026-12-03-messy.wzd");
    const run = harness([answer(VALID)], { existing: [taken] });
    expect(await generate(request, run.deps)).toBe(0);
    expect(run.files.get(taken)).toBe("old");
    expect(run.files.get(join(DRAFTS, "2026-12-03-messy-2.wzd"))).toBe(format(VALID));
  });

  it("writes to --out, with the same -2 rule", async () => {
    const out = "/elsewhere/post.wzd";
    const run = harness([answer(VALID)], { existing: [out] });
    expect(await generate({ ...request, out }, run.deps)).toBe(0);
    expect(run.files.has("/elsewhere/post-2.wzd")).toBe(true);
  });

  it("writes nothing and exits 1 when no attempt has a <body>", async () => {
    const run = harness([answer("Sorry, I can't."), answer("<head><title>T</title></head>"), answer("still no")]);
    expect(await generate(request, run.deps)).toBe(1);
    expect(run.printCalls()).toHaveLength(DEFAULT_TRIES);
    expect(run.files.size).toBe(0);
    expect(run.warned.at(-1)).toBe("The last reply has no <body>, so nothing was written.");
  });

  it("writes the last draft with its findings and exits 1 when every attempt has lint errors", async () => {
    const run = harness([answer(UNKNOWN_COMPONENT), answer(LINT_ERROR_POST)]);
    expect(await generate({ ...request, tries: 2 }, run.deps)).toBe(1);
    expect(run.files.get(join(DRAFTS, "2026-12-03-still-broken.wzd"))).toBe(format(LINT_ERROR_POST));
    expect(run.warned.join("\n")).toContain("invalid-prop-value");
  });

  it("writes nothing over the import's size limit", async () => {
    const huge = `<head>\n  <title>Huge</title>\n</head>\n\n<body>\n  <Slide>\n    <Text>${"word ".repeat(MAX_DRAFT_BYTES / 4)}</Text>\n  </Slide>\n</body>\n`;
    const run = harness([answer(huge)]);
    expect(await generate(request, run.deps)).toBe(1);
    expect(run.files.size).toBe(0);
  });

  it("writes UTF-8 text that parses into a post", async () => {
    const romanian = `<head>\n  <title>Tramvaiele circulă toată noaptea</title>\n</head>\n\n<body>\n  <Slide>\n    <Heading>Șapte linii, în fiecare noapte</Heading>\n  </Slide>\n</body>\n`;
    const run = harness([answer(romanian)]);
    expect(await generate(request, run.deps)).toBe(0);
    const [path, text] = [...run.files.entries()][0]!;
    expect(path).toBe(join(DRAFTS, "2026-12-03-tramvaiele-circula-toata-noaptea.wzd"));
    expect(new TextDecoder("utf-8", { fatal: true }).decode(new TextEncoder().encode(text))).toBe(text);
    expect(parse(text).doc.bodyElement).not.toBeNull();
  });

  it("puts the --from text in a delimited block of the request", async () => {
    const run = harness([answer(VALID)]);
    await generate({ ...request, source: { name: "article.txt", text: "The council voted on Tuesday." } }, run.deps);
    expect(run.printCalls()[0]!.stdin).toContain(
      "=== SOURCE TEXT START ===\nThe council voted on Tuesday.\n=== SOURCE TEXT END ===",
    );
  });
});

describe("parseArguments", () => {
  it("joins the topic, defaults to three tries and resolves paths against the working directory", () => {
    expect(parseArguments(["Night", "trams", "--from", "notes.txt", "--out", "x.wzd"], "/work")).toEqual({
      ok: true,
      help: false,
      args: { topic: "Night trams", tries: 3, from: "/work/notes.txt", out: "/work/x.wzd" },
    });
  });

  it("takes --slides from 1 to 10, --tries from 1 to 10 and --model", () => {
    const parsed = parseArguments(["t", "--slides", "4", "--tries", "5", "--model", "opus"], "/work");
    expect(parsed).toMatchObject({ ok: true, args: { slides: 4, tries: 5, model: "opus" } });
  });

  it("refuses a missing topic, a bad number and an unknown flag", () => {
    expect(parseArguments([], "/work")).toEqual({ ok: false, message: "Say what the post is about." });
    expect(parseArguments(["t", "--slides", "11"], "/work")).toMatchObject({ ok: false });
    expect(parseArguments(["t", "--slides", "0"], "/work")).toMatchObject({ ok: false });
    expect(parseArguments(["t", "--tries", "two"], "/work")).toMatchObject({ ok: false });
    expect(parseArguments(["t", "--publish"], "/work")).toMatchObject({ ok: false });
  });
});

describe("unfence and slugOf", () => {
  it("unfences only a fence around the whole reply", () => {
    expect(unfence("```\n<head></head>\n```")).toBe("<head></head>");
    expect(unfence("<head></head>")).toBe("<head></head>");
  });

  it("slugs a title to ASCII, and falls back when it has none", () => {
    expect(slugOf("Șapte linii, în fiecare noapte!")).toBe("sapte-linii-in-fiecare-noapte");
    expect(slugOf("")).toBe("draft");
    expect(slugOf("x".repeat(100))).toHaveLength(60);
  });
});

describe("writeNewFile", () => {
  it("makes the folder, writes UTF-8, and refuses to overwrite an existing file", async () => {
    const dir = await mkdtemp(join(tmpdir(), "newspapper-cli-test-"));
    try {
      const path = join(dir, "drafts", "2026-12-03-post.wzd");
      expect(await writeNewFile(path, "Șapte linii\n")).toBe(true);
      expect(await writeNewFile(path, "replacement\n")).toBe(false);
      expect(readFileSync(path, "utf8")).toBe("Șapte linii\n");
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
