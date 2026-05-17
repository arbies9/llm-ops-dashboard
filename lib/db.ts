import Database from "better-sqlite3";
import path from "node:path";
import type { CallLog } from "@/src/proxy";

const SQLITE_PATH =
  process.env.SQLITE_PATH ?? path.join(process.cwd(), "llm-ops.sqlite");

let _db: Database.Database | null = null;

function db() {
  if (_db) return _db;
  _db = new Database(SQLITE_PATH);
  _db.pragma("journal_mode = WAL");
  _db.exec(`
    CREATE TABLE IF NOT EXISTS calls (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      timestamp INTEGER NOT NULL,
      route TEXT NOT NULL,
      model TEXT NOT NULL,
      latency_ms INTEGER NOT NULL,
      prompt_tokens INTEGER NOT NULL,
      completion_tokens INTEGER NOT NULL,
      cost_usd REAL NOT NULL,
      cache_hit INTEGER NOT NULL,
      error TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_calls_timestamp ON calls(timestamp);
  `);
  return _db;
}

export function insertCall(log: CallLog) {
  db()
    .prepare(
      `INSERT INTO calls
       (timestamp, route, model, latency_ms, prompt_tokens, completion_tokens, cost_usd, cache_hit, error)
       VALUES (@timestamp, @route, @model, @latency_ms, @prompt_tokens, @completion_tokens, @cost_usd, @cache_hit, @error)`
    )
    .run({ ...log, cache_hit: log.cache_hit ? 1 : 0 });
}

export type CallRow = CallLog & { id: number };

export function recentCalls(limit = 100): CallRow[] {
  return db()
    .prepare(
      `SELECT id, timestamp, route, model, latency_ms, prompt_tokens, completion_tokens,
              cost_usd, cache_hit, error
       FROM calls ORDER BY timestamp DESC LIMIT ?`
    )
    .all(limit)
    .map((r) => {
      const row = r as CallRow & { cache_hit: number | boolean };
      return { ...row, cache_hit: !!row.cache_hit };
    });
}

export type Summary = {
  count: number;
  p50_ms: number;
  p95_ms: number;
  total_cost_usd: number;
  error_rate: number;
};

export function summary(sinceMs?: number): Summary {
  const since = sinceMs ?? 0;
  const rows = db()
    .prepare(`SELECT latency_ms, cost_usd, error FROM calls WHERE timestamp >= ?`)
    .all(since) as Array<{ latency_ms: number; cost_usd: number; error: string | null }>;

  if (rows.length === 0) {
    return { count: 0, p50_ms: 0, p95_ms: 0, total_cost_usd: 0, error_rate: 0 };
  }

  const latencies = rows.map((r) => r.latency_ms).sort((a, b) => a - b);
  const p = (q: number) =>
    latencies[Math.min(latencies.length - 1, Math.floor(q * latencies.length))];
  const errors = rows.filter((r) => r.error).length;

  return {
    count: rows.length,
    p50_ms: p(0.5),
    p95_ms: p(0.95),
    total_cost_usd: rows.reduce((s, r) => s + r.cost_usd, 0),
    error_rate: errors / rows.length,
  };
}
