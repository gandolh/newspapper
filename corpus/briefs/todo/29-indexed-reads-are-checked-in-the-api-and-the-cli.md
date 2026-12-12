# Task 29: Indexed reads are checked in the API and the CLI

**Depends on:** [28](28-indexed-reads-are-checked-in-core.md): both import `core`, so its errors show here until it is done.

**Builder:** Sonnet.

**Before you start:** run `brief-board guide`.

## Context

The second of three briefs that turn on TypeScript's check for reads like `list[3]` ([28](28-indexed-reads-are-checked-in-core.md) has the why and the rules). This one covers the API, the local `generate` command and the browser specs.

## The size (measured 2026-12-12, before brief 28)

- `api`: 51 errors in 18 files, 35 in the source and 16 in tests.
- `cli`: 35, and `e2e`: 2. Some of these are `core`'s and go with brief 28.

## Decisions

All settled. None is open.

- **Brief 28's rules hold**: guards in the source, `!` only in tests, no behaviour change.
- **In a route, a missing row answers what the route answers today** for something not found. No new error shape.
- **The flag goes into `api/tsconfig.json`, `cli/tsconfig.json` and `e2e/tsconfig.json`** for now. Brief 30 moves it to the base.

## Files you OWN

- `api/src/**`, `cli/src/**`, `e2e/**`, and their three `tsconfig.json`
- `corpus/wiki/status.md`, `corpus/log.md`

## Files you must NOT touch

- `core/`, `ui/`, `tsconfig.base.json`, `eslint.config.js`, the database schema

## Acceptance

- `npm run typecheck` passes with the flag on in `core`, `api`, `cli` and `e2e`.
- `git diff` adds no `!` to a source file that isn't a test.
- `npm run check` passes.

## Owner steps

- Deploy Newspapper after brief 30, once for all three.
