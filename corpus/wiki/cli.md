---
summary: The local generate CLI (cli/, npm run generate, brief 25, 2026-12-03). How it drafts a .wzd post with Claude through claude -p on the owner's Claude Code login, the flags it passes and the Claude Code docs pages they come from (--safe-mode keeps the owner's hooks, plugins and CLAUDE.md out), the auth pre-check, the validate-and-retry loop, where the draft lands, the exit codes, and the self-contained claude-print runner. Not in the image.
updated: 2026-12-03
---

# The generate CLI

`npm run generate` drafts one post as a `.wzd` file with Claude. The owner imports the file from Posts with Import .wzd
(brief 24) and edits it there before anything renders. It is the one place this repo calls a model; the app calls none
([decision](./decisions.md#no-llm-in-the-product)). It runs on the owner's machine only: the Dockerfile copies `core`,
`api` and `ui`, and the vps-deploy stack's sources do not name `cli`, so it never ships.

## Running it

```bash
npm run generate -- "<what the post is about>" [--from <file>] [--slides <n>] [--out <path>] [--model <name>] [--tries <n>]
```

| Option | What it does |
|---|---|
| `--from <file>` | Adds a text file to write from (an article saved from the Reader, notes) in a delimited block of the request. Only the file's name goes into the request, not its path. |
| `--slides <n>` | Asks for that many slides, 1 to 10. |
| `--out <path>` | Writes there instead of `drafts/<date>-<slug>.wzd`. |
| `--model <name>` | Passes `--model` to Claude Code. Without it, Claude Code picks its default. |
| `--tries <n>` | Attempts in all, 1 to 10. Default 3. |

The root script hands over to the workspace (`npm run generate --workspace=@newspapper/cli --`), which runs `tsx
src/generate.ts` in `cli/`. So relative `--from` and `--out` paths resolve against `INIT_CWD`, the folder npm was
started in. Every attempt is one call on the subscription's quota.

| Exit | When |
|---|---|
| 0 | A draft passed the linter and was written. |
| 1 | The last draft still had lint errors and was written anyway; or no reply had a `<body>`, or the draft was over 256 KB, and nothing was written. |
| 2 | A usage mistake, an unreadable `--from` file, Claude Code not installed, or not signed in. |
| 3 | Claude Code answered without a draft: stdout that is not JSON, no string `result`, or `is_error: true`. It prints the text, the child's exit code and its stderr, and does not retry (a usage limit does not lift by asking again). |

## The call

First `claude auth status`, in an empty temporary directory with the same stripped environment. Exit 0 goes on. Exit 1
stops with "Sign in to Claude Code first: run claude and log in with your subscription." No `claude` on the PATH stops
with "Claude Code is not installed." Its stdout names the account and is never printed.

Then, per attempt, a fresh child:

```
claude -p --output-format json --tools "" --no-session-persistence --strict-mcp-config
       --disable-slash-commands --safe-mode --system-prompt <prompt> [--model <name>]
```

The request goes in on stdin. The child runs in a new empty temporary directory, removed afterwards, so no project's
`CLAUDE.md`, settings or hooks load. Its environment is the shell's without `ANTHROPIC_API_KEY` and
`ANTHROPIC_AUTH_TOKEN`, which outrank the subscription login in `-p` (authentication page, "Authentication
precedence"). Never `--bare`: bare mode reads no OAuth login, only an API key (headless page, "Start faster with bare
mode").

The pages, read on 2026-12-03 against Claude Code 2.1.328; every flag is also in `claude --help`:

- `--output-format json` prints one object with `result` (headless page, "Get structured output"). `subtype` and
  `is_error` come from the Agent SDK's result type, so the CLI prints `subtype` when present and requires neither.
- `--tools ""` turns every built-in tool off, but not MCP tools (CLI reference). `--strict-mcp-config` skips the MCP
  servers configured in `.mcp.json`, `~/.claude.json` or a plugin and loads only those passed with `--mcp-config`,
  which is none here, and safe mode lists MCP servers among what it turns off. No page says whether the claude.ai
  connectors count as either.
- `--no-session-persistence` saves nothing to the session list; `--disable-slash-commands` loads no skills or commands
  (CLI reference).
- **`--safe-mode` keeps the owner's user-level setup out.** The CLI reference says it starts "with your
  customizations disabled" and that "Authentication, model selection, built-in tools, and permissions work normally,
  which differs from `--bare`". The debug-your-config page, "Test against a clean configuration", lists what it turns
  off: `CLAUDE.md`, skills, plugins, hooks, MCP servers, auto memory. Managed (organization) settings stay on.
  The brief named two other candidates. `--setting-sources project` drops user settings, the user `CLAUDE.md` and
  synced plugins (the Agent SDK's `settingSources` page, the plugins page), but no page says the login survives it,
  and auto memory sits outside it. `--settings '{"disableAllHooks": true}'` (hooks page) stops hooks only.
- `claude auth status` exits 0 when signed in and 1 when not (CLI reference).

The headless page says `--bare` "will become the default for `-p` in a future release". If that lands, a plain
`claude -p` stops reading the subscription login, and the sign is an exit 3 about the login on a machine that is
signed in. The fix then is the opt-out flag that release documents.

No test reaches the real `claude`; the owner's first run is the first real call.

## The prompt

`cli/src/prompt.ts` builds the system prompt from the catalogue on every run, so it follows the catalogue when that
changes: the six head fields with the title required, every `WZD_COMPONENTS` entry with its description, props
(scale values and defaults, free text, required), children and placement, the syntax rules from
[markup.md](./markup.md#syntax-details), the bindings, the slide limit from `WZD_LINT_DEFAULTS`, the "full head"
document from `samples.ts` as the example, and the contract: the document only, from `<head>` to `</body>`. The post's
words follow the language of the request or of the source text. Two lines come from outside the catalogue: use only
the facts given, and leave out `<Image>`, since it names an upload and a draft has none (the linter passes a made-up
`src`). The request adds the topic, the slide count and today's date, for `<date>`.

## Validate, then retry

The reply's `result` loses a surrounding code fence, then goes through `parse` and `lint` from
`@newspapper/core/wizard`, the code behind the editor's findings list. An error fails the attempt; warnings print and
pass. A failed attempt starts a fresh call, not `--resume`, so nothing lands in the session list. Its request is the
original one, the previous document and its findings as `line:column rule message` lines, and it asks for the whole
corrected document.

## The file

A passing document goes through `format()` to `drafts/<date>-<slug of its title>.wzd` at the repo root, or to `--out`.
`/drafts/` is gitignored, anchored like `/uploads/`. The date is the local one from the clock; the slug is ASCII with
diacritics dropped, at most 60 characters, and `draft` for a post with no title. An existing file is never overwritten:
the name gains `-2`, then `-3`. The file is UTF-8 and at most 256 KB, the limit Import .wzd keeps (`MAX_IMPORT_BYTES`
in `ui/src/components/posts/importWzd.ts`; the CLI has its own `MAX_DRAFT_BYTES`, as it imports nothing from `ui`).
When the last attempt still has errors but has a `<body>`, it is written all the same and the run exits 1, because the
import opens such a post with its findings to fix by hand.

## Code

| File | What |
|---|---|
| `cli/src/generate.ts` | The entry: `parseArguments`, `generate(request, deps)` and `main`. The deps are the runner, the environment, the clock, the file writer, the drafts folder and two printers. |
| `cli/src/prompt.ts` | `systemPrompt()`, `firstRequest()`, `retryRequest()`. |
| `cli/src/config.ts` | The one reader of `process.env`: the environment and `INIT_CWD`. |
| `cli/src/claude-print/index.ts` | The `claude -p` runner. |

`claude-print/` is built for the planned `libraries` repository (the skills library's task 54): one entry file,
`node:` imports only, no newspapper import or type in its API. It exports `processRunner(command)`, the spawn wrapper
the tests run against `node` and a missing command; `subscriptionEnv`; `printArgs`; `claudeAuth`; `claudePrint`;
`readPrintReply`; `inEmptyDirectory`; and `ISOLATION_FLAG`.

The gates reach it: `tsc -p cli` in `typecheck`, `cli/**/*.test.{ts,tsx}` in vitest's `include`, `cli/src` in the
depcruise list of `check:conventions`, and knip finds the workspace from the root `workspaces` (a stray file in
`cli/src` is reported). `eslint .` lints it with no config change: the CLI prints through `process.stdout.write`, and
only `config.ts`, which the house `env` glob allows, reads `process.env`. The tests drive `generate` with a fake runner
and never call Claude.
