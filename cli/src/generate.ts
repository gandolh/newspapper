import { mkdir, readFile, writeFile } from "node:fs/promises";
import { basename, dirname, join, parse as parsePath, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import {
  WZD_LINT_DEFAULTS,
  format,
  formatDiagnostic,
  hasErrors,
  lint,
  parse,
  sortDiagnostics,
  type WzdDiagnostic,
} from "@newspapper/core/wizard";
import { claudeAuth, claudePrint, processRunner, type ChildEnv, type ClaudeRunner } from "./claude-print/index.js";
import { readConfig, type CliConfig } from "./config.js";
import { firstRequest, retryRequest, systemPrompt } from "./prompt.js";

export const MAX_DRAFT_BYTES = 256 * 1024;
export const DEFAULT_TRIES = 3;
const MAX_TRIES = 10;
const MAX_SUFFIX = 1000;
const IMPORT_HINT = "Import it from Posts with Import .wzd.";

export const USAGE = [
  'Usage: npm run generate -- "<what the post is about>" [options]',
  "",
  "Drafts a post as a .wzd file with Claude, through your Claude Code login.",
  "",
  "  --from <file>    a text file to write from, such as an article or notes",
  `  --slides <n>     how many slides, 1 to ${WZD_LINT_DEFAULTS.maxSlides}`,
  "  --out <path>     where to write the draft (default: drafts/<date>-<title>.wzd)",
  "  --model <name>   the Claude model, such as sonnet or opus (default: Claude Code's)",
  `  --tries <n>      attempts in all, 1 to ${MAX_TRIES} (default: ${DEFAULT_TRIES})`,
].join("\n");

export interface GenerateRequest {
  topic: string;
  source?: { name: string; text: string };
  slides?: number;
  out?: string;
  model?: string;
  tries: number;
}

export interface GenerateDeps {
  runner: ClaudeRunner;
  env: ChildEnv;
  now: () => Date;
  writeNew: (path: string, text: string) => Promise<boolean>;
  draftsDir: string;
  print: (line: string) => void;
  warn: (line: string) => void;
}

export interface ParsedArguments {
  topic: string;
  from?: string;
  slides?: number;
  out?: string;
  model?: string;
  tries: number;
}

export type ArgumentsResult =
  { ok: true; help: true } | { ok: true; help: false; args: ParsedArguments } | { ok: false; message: string };

interface DraftCheck {
  source: string;
  findings: WzdDiagnostic[];
  passes: boolean;
  isPost: boolean;
  title: string;
}

function wholeNumber(value: string, min: number, max: number): number | null {
  if (!/^\d+$/.test(value)) return null;
  const n = Number(value);
  return n >= min && n <= max ? n : null;
}

export function parseArguments(argv: readonly string[], workingDirectory: string): ArgumentsResult {
  let parsed;
  try {
    parsed = parseArgs({
      args: [...argv],
      allowPositionals: true,
      strict: true,
      options: {
        from: { type: "string" },
        slides: { type: "string" },
        out: { type: "string" },
        model: { type: "string" },
        tries: { type: "string" },
        help: { type: "boolean", short: "h" },
      },
    });
  } catch (error) {
    return { ok: false, message: (error as Error).message };
  }
  const { values, positionals } = parsed;
  if (values.help) return { ok: true, help: true };

  const topic = positionals.join(" ").trim();
  if (!topic) return { ok: false, message: "Say what the post is about." };

  const args: ParsedArguments = { topic, tries: DEFAULT_TRIES };
  if (values.slides !== undefined) {
    const slides = wholeNumber(values.slides, 1, WZD_LINT_DEFAULTS.maxSlides);
    if (slides === null) {
      return { ok: false, message: `--slides takes a whole number from 1 to ${WZD_LINT_DEFAULTS.maxSlides}.` };
    }
    args.slides = slides;
  }
  if (values.tries !== undefined) {
    const tries = wholeNumber(values.tries, 1, MAX_TRIES);
    if (tries === null) return { ok: false, message: `--tries takes a whole number from 1 to ${MAX_TRIES}.` };
    args.tries = tries;
  }
  if (values.model !== undefined) {
    if (!values.model.trim()) return { ok: false, message: "--model needs a model name." };
    args.model = values.model.trim();
  }
  if (values.from !== undefined) args.from = resolve(workingDirectory, values.from);
  if (values.out !== undefined) args.out = resolve(workingDirectory, values.out);
  return { ok: true, help: false, args };
}

const FENCE = /^\s*```[^\n]*\n([\s\S]*?)\n?\s*```\s*$/;

export function unfence(text: string): string {
  const match = FENCE.exec(text);
  return match ? match[1] : text;
}

export function slugOf(title: string): string {
  const slug = title
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/, "");
  return slug || "draft";
}

function isoDate(date: Date): string {
  const pad = (n: number): string => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function checkDraft(text: string): DraftCheck {
  const parsed = parse(text);
  const findings = sortDiagnostics([...parsed.errors, ...lint(parsed.doc)]);
  return {
    source: parsed.source,
    findings,
    passes: !hasErrors(findings),
    isPost: parsed.doc.bodyElement !== null,
    title: parsed.doc.head.title ?? "",
  };
}

async function writeUnique(target: string, text: string, deps: GenerateDeps): Promise<string> {
  const { dir, name, ext } = parsePath(target);
  for (let n = 1; n <= MAX_SUFFIX; n++) {
    const candidate = n === 1 ? target : join(dir, `${name}-${n}${ext}`);
    if (await deps.writeNew(candidate, text)) return candidate;
  }
  throw new Error(`${target} and ${MAX_SUFFIX - 1} numbered copies of it already exist.`);
}

async function writeDraft(
  check: DraftCheck,
  request: GenerateRequest,
  today: string,
  deps: GenerateDeps,
): Promise<boolean> {
  const text = format(check.source);
  const bytes = new TextEncoder().encode(text).byteLength;
  if (bytes > MAX_DRAFT_BYTES) {
    deps.warn(
      `The draft is ${Math.ceil(bytes / 1024)} KB, over the ${MAX_DRAFT_BYTES / 1024} KB that Import .wzd takes. Nothing was written.`,
    );
    return false;
  }
  const target = request.out ?? join(deps.draftsDir, `${today}-${slugOf(check.title)}.wzd`);
  const path = await writeUnique(target, text, deps);
  deps.print(path);
  deps.print(IMPORT_HINT);
  return true;
}

function reportAuth(state: Awaited<ReturnType<typeof claudeAuth>>, deps: GenerateDeps): boolean {
  switch (state.state) {
    case "signed-in":
      return true;
    case "not-installed":
      deps.warn("Claude Code is not installed.");
      return false;
    case "signed-out":
      deps.warn("Sign in to Claude Code first: run claude and log in with your subscription.");
      return false;
    case "unknown":
      deps.warn(`claude auth status exited with ${state.code}. ${state.stderr.trim()}`.trim());
      return false;
  }
}

export async function generate(request: GenerateRequest, deps: GenerateDeps): Promise<number> {
  if (!reportAuth(await claudeAuth(deps.runner, deps.env), deps)) return 2;

  const today = isoDate(deps.now());
  const options = { systemPrompt: systemPrompt(), ...(request.model ? { model: request.model } : {}) };
  const original = firstRequest({
    topic: request.topic,
    today,
    ...(request.slides === undefined ? {} : { slides: request.slides }),
    ...(request.source ? { source: request.source } : {}),
  });

  let stdin = original;
  let last: DraftCheck | null = null;
  for (let attempt = 1; attempt <= request.tries; attempt++) {
    deps.warn(`Asking Claude for a draft, attempt ${attempt} of ${request.tries}.`);
    const reply = await claudePrint(stdin, options, deps.runner, deps.env);
    if (reply.subtype !== undefined) deps.warn(`Claude Code replied: ${reply.subtype}.`);
    if (!reply.ok) {
      deps.warn(`Claude Code returned no draft (exit ${reply.code}). ${reply.message}`);
      if (reply.stderr.trim()) deps.warn(reply.stderr.trim());
      return 3;
    }

    const check = checkDraft(unfence(reply.result));
    for (const finding of check.findings) deps.warn(formatDiagnostic(finding));
    if (check.passes) return (await writeDraft(check, request, today, deps)) ? 0 : 1;

    last = check;
    if (attempt < request.tries) {
      deps.warn("The draft has errors. Asking again with its findings.");
      stdin = retryRequest(original, check.source, check.findings);
    }
  }

  if (last?.isPost) {
    deps.warn("The last draft still has errors. It is written anyway, for you to fix in the editor.");
    await writeDraft(last, request, today, deps);
    return 1;
  }
  deps.warn("The last reply has no <body>, so nothing was written.");
  return 1;
}

export async function writeNewFile(path: string, text: string): Promise<boolean> {
  await mkdir(dirname(path), { recursive: true });
  try {
    await writeFile(path, text, { encoding: "utf8", flag: "wx" });
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "EEXIST") return false;
    throw error;
  }
}

function realDeps(config: CliConfig): GenerateDeps {
  return {
    runner: processRunner("claude"),
    env: config.env,
    now: () => new Date(),
    writeNew: writeNewFile,
    draftsDir: fileURLToPath(new URL("../../drafts/", import.meta.url)),
    print: (line) => process.stdout.write(`${line}\n`),
    warn: (line) => process.stderr.write(`${line}\n`),
  };
}

async function main(argv: readonly string[]): Promise<number> {
  const config = readConfig();
  const deps = realDeps(config);
  const parsed = parseArguments(argv, config.workingDirectory);
  if (!parsed.ok) {
    deps.warn(parsed.message);
    deps.warn(USAGE);
    return 2;
  }
  if (parsed.help) {
    deps.print(USAGE);
    return 0;
  }

  const { from, ...rest } = parsed.args;
  const request: GenerateRequest = { ...rest };
  if (from !== undefined) {
    try {
      request.source = { name: basename(from), text: await readFile(from, "utf8") };
    } catch (error) {
      deps.warn(`Could not read ${from}. ${(error as Error).message}`);
      return 2;
    }
  }
  try {
    return await generate(request, deps);
  } catch (error) {
    deps.warn((error as Error).message);
    return 1;
  }
}

const entry = process.argv[1];
if (entry !== undefined && import.meta.url === pathToFileURL(resolve(entry)).href) {
  process.exitCode = await main(process.argv.slice(2));
}
