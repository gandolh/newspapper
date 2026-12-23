import type { DB } from "./db.js";

const withLower = new WeakSet<DB>();

function ensureLower(db: DB): void {
  if (withLower.has(db)) return;
  db.function("np_lower", { deterministic: true }, (value: unknown) =>
    typeof value === "string" ? value.toLowerCase() : value,
  );
  withLower.add(db);
}

export function containsClause(
  db: DB,
  params: Record<string, unknown>,
  columns: readonly string[],
  name: string,
  text: string,
): string {
  ensureLower(db);
  params[name] = text.toLowerCase();
  return `(${columns.map((column) => `instr(np_lower(${column}), @${name}) > 0`).join(" OR ")})`;
}
