import { getDb } from "@newspapper/core";
import type { DB } from "@newspapper/core";
import { resolveDbPath } from "../config.js";

let _db: DB | null = null;

export function db(): DB {
  if (_db === null || !_db.open) {
    _db = getDb(resolveDbPath());
  }
  return _db;
}

export function resetDb(): void {
  if (_db !== null && _db.open) {
    _db.close();
  }
  _db = null;
}
