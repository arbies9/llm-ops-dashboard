import Link from "next/link";
import {
  dailySpend,
  modelBreakdown,
  recentCalls,
  routeBreakdown,
  summary,
  type Summary,
} from "@/lib/db";

export const dynamic = "force-dynamic";

const integer = new Intl.NumberFormat("en-US");
type Tone = "amber" | "emerald" | "neutral" | "red";

function fmtCost(n: number) {
  if (n === 0) return "$0.00";
  if (n < 0.01) return `$${n.toFixed(4)}`;
  return `$${n.toFixed(2)}`;
}

function fmtPercent(n: number) {
  return `${(n * 100).toFixed(1)}%`;
}

function fmtTime(ts: number) {
  return new Date(ts).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
  });
}

function healthState(
  summary24h: Summary,
  apiReady: boolean
): { label: string; tone: Tone; detail: string } {
  if (!apiReady) {
    return {
      label: "Needs key",
      tone: "amber",
      detail: "Set OPENAI_API_KEY before proxy traffic can be forwarded.",
    };
  }

  if (summary24h.count === 0) {
    return {
      label: "Idle",
      tone: "neutral",
      detail: "No calls have reached the proxy in the last 24 hours.",
    };
  }

  if (summary24h.error_rate >= 0.05 || summary24h.p95_ms >= 5000) {
    return {
      label: "Watch",
      tone: "red",
      detail: "Latency or upstream errors are above the default review threshold.",
    };
  }

  return {
    label: "Healthy",
    tone: "emerald",
    detail: "Recent traffic is inside the default latency and error thresholds.",
  };
}

function ToneBadge({
  label,
  tone,
}: {
  label: string;
  tone: Tone;
}) {
  const classes = {
    amber:
      "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-300",
    emerald:
      "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-300",
    neutral:
      "border-neutral-200 bg-neutral-100 text-neutral-600 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300",
    red: "border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300",
  };

  return (
    <span className={`rounded-full border px-3 py-1 text-xs font-medium ${classes[tone]}`}>
      {label}
    </span>
  );
}

function StatCard({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail: string;
}) {
  return (
    <div className="rounded-lg border border-neutral-200 bg-white p-4 shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
      <div className="text-xs font-medium uppercase tracking-wide text-neutral-500">
        {label}
      </div>
      <div className="mt-3 text-2xl font-semibold tabular-nums text-neutral-950 dark:text-white">
        {value}
      </div>
      <div className="mt-2 text-xs leading-5 text-neutral-500">{detail}</div>
    </div>
  );
}

export default function Dashboard() {
  const apiReady = Boolean(process.env.OPENAI_API_KEY);
  const since24h = Date.now() - 24 * 60 * 60 * 1000;
  const summary24h = summary(since24h);
  const summaryAll = summary();
  const rows = recentCalls(50);
  const models = modelBreakdown(since24h);
  const routes = routeBreakdown(since24h);
  const spend = dailySpend(7);
  const maxSpend = Math.max(...spend.map((day) => day.cost_usd), 0);
  const health = healthState(summary24h, apiReady);

  const totalTokens =
    summary24h.total_prompt_tokens + summary24h.total_completion_tokens;

  const stats = [
    {
      label: "Calls",
      value: integer.format(summary24h.count),
      detail: `${integer.format(summaryAll.count)} total logged`,
    },
    {
      label: "Latency",
      value: `${summary24h.p95_ms} ms`,
      detail: `p95, with p50 at ${summary24h.p50_ms} ms`,
    },
    {
      label: "Spend",
      value: fmtCost(summary24h.total_cost_usd),
      detail: `${fmtCost(summary24h.total_cost_usd * 30)} projected monthly`,
    },
    {
      label: "Reliability",
      value: fmtPercent(summary24h.error_rate),
      detail: `${fmtPercent(summary24h.cache_hit_rate)} cache hit rate`,
    },
    {
      label: "Tokens",
      value: integer.format(totalTokens),
      detail: `${integer.format(summary24h.total_prompt_tokens)} in, ${integer.format(
        summary24h.total_completion_tokens
      )} out`,
    },
    {
      label: "Average latency",
      value: `${summary24h.avg_latency_ms} ms`,
      detail: "Mean wall-clock time through the proxy",
    },
  ];

  return (
    <main className="min-h-screen overflow-x-hidden">
      <header className="border-b border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-950">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <Link href="/" className="text-sm font-semibold">
              llm-ops-dashboard
            </Link>
            <p className="mt-1 text-xs text-neutral-500">
              Rolling 24h view from local proxy logs.
            </p>
          </div>
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:justify-end sm:gap-3">
            <ToneBadge label={health.label} tone={health.tone} />
            <Link
              href="/"
              className="rounded-md border border-neutral-200 px-3 py-2 text-sm font-medium transition hover:bg-neutral-100 dark:border-neutral-800 dark:hover:bg-neutral-900"
            >
              Overview
            </Link>
          </div>
        </div>
      </header>

      <section className="mx-auto w-full max-w-7xl px-6 py-8">
        <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold text-neutral-950 dark:text-white sm:text-3xl">
              LLM operations dashboard
            </h1>
            <p className="mt-3 max-w-3xl text-sm leading-6 text-neutral-600 dark:text-neutral-300">
              This page turns proxy logs into the core signals needed to decide
              whether an LLM feature is fast enough, cheap enough, cached enough,
              and reliable enough to keep shipping.
            </p>
          </div>

          <div className="min-w-0 rounded-lg border border-neutral-200 bg-white p-4 shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Operational readout</h2>
              <ToneBadge label={health.label} tone={health.tone} />
            </div>
            <p className="mt-3 text-sm leading-6 text-neutral-600 dark:text-neutral-300">
              {health.detail}
            </p>
            <div className="mt-4 grid grid-cols-1 gap-3 text-xs text-neutral-500 sm:grid-cols-2">
              <div className="rounded-md bg-neutral-100 p-3 dark:bg-neutral-950">
                <div>Proxy endpoint</div>
                <code className="mt-1 block text-neutral-800 dark:text-neutral-200">
                  /api/proxy
                </code>
              </div>
              <div className="rounded-md bg-neutral-100 p-3 dark:bg-neutral-950">
                <div>Storage</div>
                <code className="mt-1 block text-neutral-800 dark:text-neutral-200">
                  SQLite
                </code>
              </div>
            </div>
          </div>
        </div>

        <section className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {stats.map((stat) => (
            <StatCard key={stat.label} {...stat} />
          ))}
        </section>
      </section>

      <section className="border-y border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900">
        <div className="mx-auto grid w-full max-w-7xl gap-8 px-6 py-8 lg:grid-cols-[1fr_1fr]">
          <div className="min-w-0">
            <div className="flex items-end justify-between gap-4">
              <div>
                <h2 className="text-sm font-semibold">Spend trend</h2>
                <p className="mt-1 text-xs text-neutral-500">
                  Last 7 calendar days.
                </p>
              </div>
              <span className="text-xs text-neutral-500">
                {fmtCost(spend.reduce((sum, day) => sum + day.cost_usd, 0))}
              </span>
            </div>
            <div className="mt-5 grid gap-3">
              {spend.map((day) => (
                <div key={day.timestamp} className="grid grid-cols-[72px_1fr_72px] items-center gap-3">
                  <div className="text-xs text-neutral-500">{day.day}</div>
                  <div className="h-3 overflow-hidden rounded-full bg-neutral-100 dark:bg-neutral-800">
                    <div
                      className="h-full rounded-full bg-teal-500"
                      style={{
                        width:
                          maxSpend > 0 && day.calls > 0
                            ? `${Math.max(4, (day.cost_usd / maxSpend) * 100)}%`
                            : "0%",
                      }}
                    />
                  </div>
                  <div className="text-right text-xs tabular-nums text-neutral-500">
                    {fmtCost(day.cost_usd)}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="min-w-0">
            <div className="flex items-end justify-between gap-4">
              <div>
                <h2 className="text-sm font-semibold">Routes in 24h</h2>
                <p className="mt-1 text-xs text-neutral-500">
                  Which proxy entry points are producing traffic.
                </p>
              </div>
            </div>
            {routes.length === 0 ? (
              <p className="mt-5 rounded-md border border-dashed border-neutral-300 p-4 text-sm text-neutral-500 dark:border-neutral-700">
                No route activity yet.
              </p>
            ) : (
              <div className="mt-5 grid gap-3">
                {routes.map((route) => (
                  <div
                    key={route.key}
                    className="rounded-md border border-neutral-200 p-4 dark:border-neutral-800"
                  >
                    <div className="flex items-center justify-between gap-4">
                      <code className="text-sm font-medium">{route.key}</code>
                      <span className="text-xs text-neutral-500">
                        {integer.format(route.count)} calls
                      </span>
                    </div>
                    <div className="mt-3 grid grid-cols-3 gap-3 text-xs text-neutral-500">
                      <span>p95 {route.p95_ms} ms</span>
                      <span>{fmtCost(route.total_cost_usd)}</span>
                      <span>{fmtPercent(route.error_rate)} errors</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="mx-auto grid w-full max-w-7xl gap-8 px-6 py-8 lg:grid-cols-[0.85fr_1.15fr]">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold">Models in 24h</h2>
          <p className="mt-1 text-xs text-neutral-500">
            Cost, latency, and error shape by model.
          </p>
          {models.length === 0 ? (
            <div className="mt-5 rounded-lg border border-dashed border-neutral-300 bg-white p-6 text-sm leading-6 text-neutral-600 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300">
              No model calls are available for this window. Send a request
              through <code>/api/proxy</code> to populate this breakdown.
            </div>
          ) : (
            <div className="mt-5 max-w-full overflow-hidden rounded-lg border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900">
              <table className="w-full text-left text-xs tabular-nums">
                <thead className="bg-neutral-100 uppercase tracking-wide text-neutral-500 dark:bg-neutral-950 dark:text-neutral-400">
                  <tr>
                    <th className="px-4 py-3 font-medium">Model</th>
                    <th className="px-4 py-3 font-medium text-right">Calls</th>
                    <th className="px-4 py-3 font-medium text-right">p95</th>
                    <th className="px-4 py-3 font-medium text-right">Cost</th>
                    <th className="px-4 py-3 font-medium text-right">Errors</th>
                  </tr>
                </thead>
                <tbody>
                  {models.map((model) => (
                    <tr
                      key={model.key}
                      className="border-t border-neutral-200 dark:border-neutral-800"
                    >
                      <td className="px-4 py-3 font-medium">{model.key}</td>
                      <td className="px-4 py-3 text-right">
                        {integer.format(model.count)}
                      </td>
                      <td className="px-4 py-3 text-right">{model.p95_ms} ms</td>
                      <td className="px-4 py-3 text-right">
                        {fmtCost(model.total_cost_usd)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {fmtPercent(model.error_rate)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="min-w-0">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold">Recent calls</h2>
              <p className="mt-1 text-xs text-neutral-500">
                Last 50 proxy records, newest first.
              </p>
            </div>
          </div>

          {rows.length === 0 ? (
            <div className="mt-5 rounded-lg border border-dashed border-neutral-300 bg-white p-6 dark:border-neutral-700 dark:bg-neutral-900">
              <h3 className="text-sm font-semibold">No calls logged yet</h3>
              <p className="mt-2 text-sm leading-6 text-neutral-600 dark:text-neutral-300">
                Start the dev server and send one OpenAI-compatible request to
                the proxy. The response still comes from the upstream provider;
                the dashboard stores only operational metadata.
              </p>
              <pre className="mt-4 overflow-x-auto rounded-md bg-neutral-950 p-4 text-xs leading-6 text-neutral-100">
                <code>{`curl http://localhost:3000/api/proxy \\
  -H "content-type: application/json" \\
  -d '{"model":"gpt-4o-mini","messages":[{"role":"user","content":"ping"}]}'`}</code>
              </pre>
            </div>
          ) : (
            <div className="mt-5 max-w-full overflow-x-auto rounded-lg border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900">
              <table className="min-w-[760px] w-full text-left text-xs tabular-nums">
                <thead className="bg-neutral-100 uppercase tracking-wide text-neutral-500 dark:bg-neutral-950 dark:text-neutral-400">
                  <tr>
                    <th className="px-4 py-3 font-medium">Time</th>
                    <th className="px-4 py-3 font-medium">Route</th>
                    <th className="px-4 py-3 font-medium">Model</th>
                    <th className="px-4 py-3 font-medium text-right">Latency</th>
                    <th className="px-4 py-3 font-medium text-right">Tokens</th>
                    <th className="px-4 py-3 font-medium text-right">Cost</th>
                    <th className="px-4 py-3 font-medium">Cache</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => {
                    const tokens = row.prompt_tokens + row.completion_tokens;
                    return (
                      <tr
                        key={row.id}
                        className="border-t border-neutral-200 dark:border-neutral-800"
                      >
                        <td className="px-4 py-3 text-neutral-600 dark:text-neutral-300">
                          {fmtTime(row.timestamp)}
                        </td>
                        <td className="px-4 py-3">
                          <code>{row.route}</code>
                        </td>
                        <td className="px-4 py-3 font-medium">{row.model}</td>
                        <td className="px-4 py-3 text-right">
                          {row.latency_ms} ms
                        </td>
                        <td className="px-4 py-3 text-right">
                          {integer.format(tokens)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {fmtCost(row.cost_usd)}
                        </td>
                        <td className="px-4 py-3">
                          {row.cache_hit ? "Hit" : "Miss"}
                        </td>
                        <td className="px-4 py-3">
                          {row.error ? (
                            <span className="rounded-full bg-red-50 px-2 py-1 text-xs font-medium text-red-700 dark:bg-red-950 dark:text-red-300">
                              {row.error}
                            </span>
                          ) : (
                            <span className="rounded-full bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                              OK
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
