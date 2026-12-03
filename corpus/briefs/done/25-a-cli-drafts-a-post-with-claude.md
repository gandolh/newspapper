# Brief 25: A local CLI drafts a post as a .wzd file with Claude, through the owner's Claude Code login

**Depends on:** 24 (the import that opens its files).

**Builder:** Opus. A new workspace, a child process, a prompt built from the catalogue, and a validate-and-retry loop.

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

Filed 2026-12-02 from the owner's asks of that day (briefs 18-25).

## Context

**Library note (2026-12-02, my-personal-skills task 54):** build the `claude -p` runner in a self-contained folder with one entry file and no newspapper imports or types in its API, so the planned `libraries` repository can take it later without a rewrite.

The owner, 2026-12-02: "Can we somehow develop a cli that generates with claude, maybe a .wzd file and a json? Or only
a JSON? That can be imported easily and edited in the software."

**The format is `.wzd`.** A post is stored as its Newspapper Wizard text (`posts.markup`); the JSON-as-truth design was
rejected on 2026-08-27 ([decisions-authoring.md](../../wiki/decisions-authoring.md#the-markup-is-the-source-of-truth)).
[markup.md](../../wiki/markup.md) says the language was designed to be "emitted reliably by a language model". Brief 24
imports `.wzd` files from the Posts page. So the CLI writes one `.wzd` file and no JSON. The checker is the app's own:
`parse` and `lint` from `@newspapper/core/wizard` (browser-safe, no Node APIs), the same code the editor's findings
list runs. No second schema is needed.

**This reverses a locked call.** [decisions.md](../../wiki/decisions.md#no-llm-in-the-product), "No LLM in the product"
(2026-08-27), removed composing because model output "read as AI-generated". `CLAUDE.md` repeats it ("No model is
involved anywhere", "No CLI", the constraint "No LLM, from any provider"), as do `README.md:19`,
`corpus/wiki/overview.md:23,29` and `corpus/wiki/product.md:35`. The owner's ask of 2026-12-02 wins. The app itself
still calls no model: the CLI is a separate local tool that writes a draft, and every post is still read and edited
by a person in the app before it renders.

**How Claude is reached.** The owner has a Claude subscription and Claude Code installed and signed in (`claude`
2.1.328 on the laptop on 2026-12-02). No API key may live in the repo. The Claude Code docs (headless mode, CLI
reference, authentication; read 2026-12-02) say:

- `claude -p` with `--output-format json` prints one JSON object. The headless page names only some of its fields:
  `result` (the final text), `session_id`, `total_cost_usd` and the usage. The fuller list (`is_error`, `subtype` of
  `"success"` or an error such as `"error_max_turns"`, and `errors` in place of `result` on a failure) comes from the
  Agent SDK's result type, and the docs don't say print mode prints exactly that shape. A failure inside the run
  (missing login included) comes back in the object; the exit code is non-zero, with no documented number.
- `--bare` never reads the subscription login (OAuth or keychain), only `ANTHROPIC_API_KEY`.
- In `-p`, `ANTHROPIC_API_KEY` (and `ANTHROPIC_AUTH_TOKEN`) outrank the subscription whenever they are set.
- `claude auth status` exits 0 when signed in and 1 when not.
- `--tools ""` turns every built-in tool off; `--no-session-persistence`, `--system-prompt`, `--model`,
  `--strict-mcp-config` and `--disable-slash-commands` are documented for print mode.

## Decisions

All settled. None of them is open.

- **`claude -p` through `child_process`, not the Agent SDK.** It is Claude Code itself on the owner's login, and it adds no
  dependency, where the SDK would add a pinned package for what one child process does (this repo pins every
  dependency and keeps a do-not-add list). Never `--bare`, which would ignore the subscription.
- **The call.** `claude -p --output-format json --tools "" --no-session-persistence --strict-mcp-config
  --disable-slash-commands --system-prompt <the prompt>`, plus `--model <name>` only when the owner passes `--model`.
  The request goes in on stdin. The child runs in a fresh empty temporary directory, so no project's `CLAUDE.md`,
  settings or hooks load. That does not stop the owner's user-level hooks, plugins and `CLAUDE.md`; step 1 finds the
  documented switch for those that keeps the subscription login (`--setting-sources` limited to `project`, or a
  `--settings` value that disables hooks), and the call uses it. The child's environment has `ANTHROPIC_API_KEY` and
  `ANTHROPIC_AUTH_TOKEN` removed, so the subscription is used even when a key is set in the shell.
- **Before the first call**, `claude auth status`, with the same stripped environment: not found on the PATH ends with "Claude Code is not installed." and
  exit 2; exit 1 ends with "Sign in to Claude Code first: run claude and log in with your subscription." and exit 2.
- **The prompt is built from the catalogue, not written by hand.** The system prompt lists the six head fields
  (`WZD_HEAD_FIELDS`) and every component in `WZD_COMPONENTS` with its description, props (scales with their values
  and defaults, content props, required ones), allowed children and required parent; the syntax rules from
  [markup.md](../../wiki/markup.md) "Syntax details" (comments, quotes and no escapes, no `<` in text); the bindings;
  the slide limit (`WZD_LINT_DEFAULTS.maxSlides`, 10); one document from `core/src/wizard/samples.ts` as the example;
  and the contract: reply with the document only, from `<head>` to `</body>`. When the catalogue changes, the prompt
  follows. The words of the post are in the language of the request or the source text.
- **The command.** `npm run generate -- "<what the post is about>" [--from <file>] [--slides <n>] [--out <path>]
  [--model <name>] [--tries <n>]`. `--from` adds a text file to write from (an article saved from the Reader, notes),
  inside a delimited block in the request. `--slides` asks for that many slides (1-10).
- **Validate, then retry with the findings.** The reply's `result` loses a surrounding code fence if it has one, then
  goes through `parse` and `lint`. Any error-severity finding fails the attempt; warnings are printed and pass. A
  failed attempt starts a fresh call (default 3 attempts in all, `--tries`) whose request carries the original request,
  the previous document and its findings as `line:column rule message` lines, asking for the whole corrected document.
  A fresh call is used instead of `--resume` so nothing lands in the owner's session list; the document is a few KB,
  so resending it costs little. A reply counts as an answer when `result` is a string and `is_error` is not `true`;
  `subtype` is printed when present but never required, since the docs don't promise it. Any other reply (stdout that
  is not JSON, no `result`, `is_error: true`) ends the run with its text (`errors` or `result`) and exit 3, no retry (a
  usage limit does not get better by asking again).
- **The file.** A passing document goes through `format()` and is written to `drafts/<date>-<slug of its title>.wzd`
  at the repo root, or `--out`. `drafts/` is new and gitignored, anchored as `/drafts/` (this repo's `.gitignore` notes
  why `/uploads/` is anchored). An existing file is never overwritten; a `-2` suffix is added. The CLI prints the path
  and "Import it from Posts with Import .wzd." If the last attempt still has lint errors but parses into a post, it is
  written all the same with its findings printed and exit 1, since the import opens such a post with its findings to
  fix by hand. A reply with no `<body>` writes nothing and exits 1.
- **Where it lives.** A new workspace `cli/` (`@newspapper/cli`, private, ESM, `src/generate.ts`), run with `tsx` (the
  version `api` pins, 4.22.1), depending on `@newspapper/core` for the wizard entry. Like the `docs` workspace, it is
  not in the image: the Dockerfile copies `core`, `api` and `ui` only, and the vps-deploy stack's `sources` list does
  not name it.
- **Wired into the gates.** `vitest.config.ts`'s `include` gains `cli/**/*.test.{ts,tsx}`, the root `typecheck` gains
  `tsc -p cli --noEmit`, `check:conventions`' depcruise list gains `cli/src`, and knip sees the workspace. Each is a
  place this repo once reported green while reaching nothing ([green-because-nothing-ran.md](../../wiki/green-because-nothing-ran.md)).
- **Testable without Claude.** `generate(request, deps)` takes the runner (`(args, stdin, options) => { code, stdout,
  stderr }`), the clock and the file writer, so the tests use a fake runner and never call Claude.

## Files you OWN

- `cli/` (new: `package.json`, `tsconfig.json`, `src/generate.ts`, `src/prompt.ts`, their tests)
- Root `package.json` (the workspace, `generate`, `typecheck` and `check:conventions` scripts), `package-lock.json`,
  `vitest.config.ts`, `knip.config.js`, `.gitignore` (`/drafts/`)
- `CLAUDE.md` (the "What this is" lines, the architecture list and the constraint), `README.md` (line 19 and a short
  "Drafting with Claude" note), `docs/making-a-post.md` (one paragraph)
- The closeout: the outcome note, `corpus/log.md`, `corpus/wiki/status.md`, `corpus/wiki/decisions.md` (a revisit
  entry under "No LLM in the product": the app calls no model; a local CLI drafts `.wzd` through the owner's Claude
  Code login, 2026-12-02, with the owner's words), `overview.md`, `product.md`, `commands.md`, `architecture.md`,
  `modules.md`, `dependencies.md` (`tsx` in `cli`)

## Files you must NOT touch

- `core/`, `api/`, `ui/` (the CLI only reads `@newspapper/core/wizard`).
- `infrastructure/Dockerfile`, the vps-deploy checkout.
- Any `.env` file. No key, token or login is written anywhere.

## What to do

1. Read `core/src/wizard/catalogue.ts`, `lint.ts` (`WZD_LINT_DEFAULTS`), `samples.ts` and the "Syntax details" of
   `markup.md`. Read the Claude Code headless, CLI reference and settings pages again and check the flags in Decisions
   against them and against `claude --help`; if one is gone, say so in the outcome and use its documented replacement.
   Find the documented way to keep the owner's user-level hooks, plugins and `CLAUDE.md` out of the call without
   `--bare`, and write down which flag the CLI uses and the page that says so.
2. The workspace and its wiring into the gates. Add one deliberately failing test under `cli/` and see `npm test` fail,
   then remove it.
3. `prompt.ts`: the system prompt from the catalogue. Test: every renderable component name and every head field
   appears in it; the sample in it parses and lints clean.
4. `generate.ts`: arguments, the auth pre-check, the call, validation, retries, the file. Tests with a fake runner: a
   valid first reply writes one formatted file and makes one call; an invalid first reply (an unknown component) then a
   valid one makes two calls, and the second request holds the first document and the `unknown-component` finding; a
   fenced reply is unfenced; `is_error: true` exits 3 after one call; a reply with a string `result` and no `subtype`
   or `is_error` field counts as an answer; a missing `claude` exits 2 with its message; the
   runner's environment has no `ANTHROPIC_API_KEY` or `ANTHROPIC_AUTH_TOKEN`; the arguments hold `--tools ""` and
   `--no-session-persistence` and never `--bare`; an existing file gets a `-2` name; a reply with no `<body>` writes
   nothing.
5. The docs and the corpus pages in Files you OWN.

## Acceptance

- [ ] The tests in steps 3 and 4 pass, and step 2 showed `npm test` reaches `cli/`.
- [ ] Outside the tests, `grep -rn "ANTHROPIC_API_KEY" cli/src` finds only the line that removes it from the child's
  environment, and `grep -rn "\-\-bare" cli/src` finds nothing.
- [ ] `git check-ignore drafts/x.wzd` prints the path; `infrastructure/Dockerfile` is unchanged.
- [ ] `npm run check` exits 0 once at the end; `bash corpus/lint.sh` passes.
- [ ] End move `ready_for_test` with test notes: the command in Owner steps and what to check (only the owner's run
  reaches the real Claude call). Nothing deploys.

## Owner steps

- No deploy: the CLI never ships to the box (the docs and `CLAUDE.md` changes don't either).
- Try it once from the repo root, signed in to Claude Code:
  `npm run generate -- "Sample City's trams will run all night from January" --slides 4`
  then Posts, Import .wzd, and pick the file it printed. This uses the subscription's quota.

## Owner decisions

- Asked 2026-12-02 (owner): "Can we somehow develop a cli that generates with claude, maybe a .wzd file and a json? Or
  only a JSON? That can be imported easily and edited in the software." This revisits "No LLM in the product".
- Settled from the code: `.wzd` only, checked by the app's own parser and linter, no JSON.
- Controller's calls (owner may overrule): `claude -p` rather than the Agent SDK; three attempts; a draft that still
  has lint errors after the last attempt is written anyway for fixing in the editor; drafts go to a gitignored
  `drafts/` folder.

## Outcome (2026-12-03)

Built in a65967b (the `cli/` workspace, its gates and the `claude-print/` runner), 21dad62 (`prompt.ts`), 5775ff1
(`generate.ts`, `config.ts`, the two `generate` scripts, `/drafts/`), 681b3d2 (`CLAUDE.md`, the README, the
walkthrough and the wiki) and aff89a4 (a real-folder test of the draft writer). On the board as Ready for test: only
the owner's run reaches Claude. The full write-up is [cli.md](../../wiki/cli.md).

- **Step 1.** Every flag in Decisions is in `claude --help` 2.1.328 and on the CLI reference page (read 2026-12-03),
  with the headless, authentication, settings and hooks pages; none is gone. The switch for the owner's user-level
  hooks, plugins and `CLAUDE.md` is `--safe-mode` (`cli/src/claude-print/index.ts:37`). The page that says so is the
  CLI reference's `--safe-mode` row: "Authentication, model selection, built-in tools, and permissions work normally,
  which differs from `--bare`". The debug-your-config page, "Test against a clean configuration", lists what it turns
  off (`CLAUDE.md`, skills, plugins, hooks, MCP servers, auto memory). It is neither of this brief's two examples:
  `--setting-sources project` drops user settings, the user `CLAUDE.md` and synced plugins (the Agent SDK's
  `settingSources` page, the plugins page), but no page says the login survives it, and auto memory sits outside it;
  `--settings '{"disableAllHooks": true}'` (hooks page) stops hooks only. The headless page also says `--bare` "will
  become the default for `-p` in a future release"; cli.md says what that would look like.
- **Step 2.** `npm test -- cli/` with `cli/src/deliberately-failing.test.ts` exited 1 and named that file; the test was
  then removed. `knip.config.js` needed no change: knip finds the workspace from the root `workspaces` and reported a
  stray file put in `cli/src`. `tsc -p cli --listFilesOnly` lists the sources and the tests.
- **Steps 3 and 4.** 44 tests: `prompt.test.ts` 9, `generate.test.ts` 24, `claude-print/index.test.ts` 11. Every case
  step 4 lists has one, plus the real spawn wrapper against `node` (stdin, an empty argument kept, the cwd, a broken
  pipe) and a missing command, and the real writer refusing to overwrite.
- **Acceptance.** Outside the tests (`--exclude='*.test.ts'`), `grep -rn "ANTHROPIC_API_KEY" cli/src` finds only
  `cli/src/claude-print/index.ts:80`, the line that removes it, and `grep -rn "\-\-bare" cli/src` finds nothing.
  `git check-ignore drafts/x.wzd` prints the path; `infrastructure/Dockerfile` is unchanged. `npm run check` exited 0
  after the last code change (1159 tests); `bash corpus/lint.sh` exits 0. `npm run generate` with `--slides 99` and
  with a missing `--from` file exit 2 before any child process, so the arguments reach the workspace script.
- **Not run.** No real Claude call and no `claude auth status` (the owner's run; quota and account details). No image
  build (local Docker gives an I/O error); the lockfile now names `cli` the way it names `docs`, which the Dockerfile
  does not copy either. No docs site build. `cli.md` is not in the docs sidebar, like `ai-tells.md` and `image.md`.

Deviations:

- `--safe-mode` in place of the brief's two candidates, for the reason above (`cli/src/claude-print/index.ts:37`).
- The runner sits in `cli/src/claude-print/index.ts`, a folder the brief's file list does not name, for the library
  note. `cli/src/config.ts:7` is the one reader of `process.env`, so `eslint.config.js` needed no change.
- Three prompt lines are not from the catalogue: use only the facts given (`cli/src/prompt.ts:106`), leave out
  `<Image>`, since the linter passes a made-up `src` (`cli/src/prompt.ts:135`), and today's date in the request, for
  `<date>` (`cli/src/prompt.ts:149`).
- Behaviour the brief leaves open: exit 2 for a usage mistake or an unreadable `--from` file
  (`cli/src/generate.ts:285`, `:299`) and for an auth status other than 0 or 1 (`:205`); `--tries` capped at 10
  (`:21`); a draft over 256 KB is refused, exit 1 (`:19`), to match Import .wzd.
- Pages outside Files you OWN: the new [cli.md](../../wiki/cli.md); `decisions.md` and `architecture.md` sat at the
  200-line cap, so the superseded single-account entry moved to `decisions-accounts.md` and the proof-sheet paragraph
  to `chrome.md`; `corpus/index.md` regenerated. `CLAUDE.md` also gained the `generate` command and `cli` in its
  check, test, ESM and Tests lines, and the README a `cli/` row in its layout table.

Owner steps: from the repo root, signed in to Claude Code, `npm run generate -- "Sample City's trams will run all night
from January" --slides 4`, then Posts, Import .wzd, and the printed file. It spends subscription quota. No deploy.
