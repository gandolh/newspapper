import { foldText } from "../util/fold.js";
import type { DB } from "./db.js";

const withFold = new WeakSet<DB>();

function ensureFold(db: DB): void {
  if (withFold.has(db)) return;
  db.function("np_fold", { deterministic: true }, (value: unknown) =>
    typeof value === "string" ? foldText(value) : value,
  );
  withFold.add(db);
}

export function containsClause(
  db: DB,
  params: Record<string, unknown>,
  columns: readonly string[],
  name: string,
  text: string,
): string {
  ensureFold(db);
  params[name] = foldText(text);
  return `(${columns.map((column) => `instr(np_fold(${column}), @${name}) > 0`).join(" OR ")})`;
}
