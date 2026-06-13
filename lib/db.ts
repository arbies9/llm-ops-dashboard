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
  avg_latency_ms: number;
  total_cost_usd: number;
  total_prompt_tokens: number;
  total_completion_tokens: number;
  cache_hit_rate: number;
  error_rate: number;
};

type MetricRow = {
  route: string;
  model: string;
  latency_ms: number;
  prompt_tokens: number;
  completion_tokens: number;
  cost_usd: number;
  cache_hit: number | boolean;
  error: string | null;
};

function emptySummary(): Summary {
  return {
    count: 0,
    p50_ms: 0,
    p95_ms: 0,
    avg_latency_ms: 0,
    total_cost_usd: 0,
    total_prompt_tokens: 0,
    total_completion_tokens: 0,
    cache_hit_rate: 0,
    error_rate: 0,
  };
}

function summarizeRows(rows: MetricRow[]): Summary {
  if (rows.length === 0) {
    return emptySummary();
  }

  const latencies = rows.map((r) => r.latency_ms).sort((a, b) => a - b);
  const p = (q: number) => {
    const index = Math.max(0, Math.ceil(q * latencies.length) - 1);
    return latencies[Math.min(latencies.length - 1, index)];
  };
  const errors = rows.filter((r) => r.error).length;
  const cacheHits = rows.filter((r) => r.cache_hit).length;

  return {
    count: rows.length,
    p50_ms: p(0.5),
    p95_ms: p(0.95),
    avg_latency_ms: Math.round(
      rows.reduce((sum, r) => sum + r.latency_ms, 0) / rows.length
    ),
    total_cost_usd: rows.reduce((s, r) => s + r.cost_usd, 0),
    total_prompt_tokens: rows.reduce((s, r) => s + r.prompt_tokens, 0),
    total_completion_tokens: rows.reduce((s, r) => s + r.completion_tokens, 0),
    cache_hit_rate: cacheHits / rows.length,
    error_rate: errors / rows.length,
  };
}

function metricRows(sinceMs?: number): MetricRow[] {
  const since = sinceMs ?? 0;
  return db()
    .prepare(
      `SELECT route, model, latency_ms, prompt_tokens, completion_tokens,
              cost_usd, cache_hit, error
       FROM calls WHERE timestamp >= ?`
    )
    .all(since) as MetricRow[];
}

export function summary(sinceMs?: number): Summary {
  return summarizeRows(metricRows(sinceMs));
}

export type BreakdownRow = Summary & {
  key: string;
};

export function modelBreakdown(sinceMs?: number): BreakdownRow[] {
  const groups = new Map<string, MetricRow[]>();

  for (const row of metricRows(sinceMs)) {
    const rows = groups.get(row.model) ?? [];
    rows.push(row);
    groups.set(row.model, rows);
  }

  return Array.from(groups.entries())
    .map(([key, rows]) => ({ key, ...summarizeRows(rows) }))
    .sort((a, b) => b.count - a.count || b.total_cost_usd - a.total_cost_usd);
}

export function routeBreakdown(sinceMs?: number): BreakdownRow[] {
  const groups = new Map<string, MetricRow[]>();

  for (const row of metricRows(sinceMs)) {
    const rows = groups.get(row.route) ?? [];
    rows.push(row);
    groups.set(row.route, rows);
  }

  return Array.from(groups.entries())
    .map(([key, rows]) => ({ key, ...summarizeRows(rows) }))
    .sort((a, b) => b.count - a.count || b.total_cost_usd - a.total_cost_usd);
}

export type DailySpendRow = {
  day: string;
  timestamp: number;
  cost_usd: number;
  calls: number;
};

export function dailySpend(days = 7): DailySpendRow[] {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - (days - 1));

  const buckets = new Map<string, DailySpendRow>();
  for (let i = 0; i < days; i += 1) {
    const date = new Date(start);
    date.setDate(start.getDate() + i);
    const timestamp = date.getTime();
    buckets.set(date.toDateString(), {
      day: date.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      timestamp,
      cost_usd: 0,
      calls: 0,
    });
  }

  const rows = db()
    .prepare(`SELECT timestamp, cost_usd FROM calls WHERE timestamp >= ?`)
    .all(start.getTime()) as Array<{ timestamp: number; cost_usd: number }>;

  for (const row of rows) {
    const date = new Date(row.timestamp);
    date.setHours(0, 0, 0, 0);
    const bucket = buckets.get(date.toDateString());
    if (!bucket) continue;
    bucket.cost_usd += row.cost_usd;
    bucket.calls += 1;
  }

  return Array.from(buckets.values()).sort((a, b) => a.timestamp - b.timestamp);
}
