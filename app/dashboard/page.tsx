import { recentCalls, summary } from "@/lib/db";

export const dynamic = "force-dynamic";

function fmtCost(n: number) {
  return `$${n.toFixed(4)}`;
}

function fmtTime(ts: number) {
  return new Date(ts).toISOString().replace("T", " ").slice(0, 19);
}

export default function Dashboard() {
  const since24h = Date.now() - 24 * 60 * 60 * 1000;
  const s24 = summary(since24h);
  const sAll = summary();
  const rows = recentCalls(50);

  const stats: Array<[string, string]> = [
    ["Calls (24h)", String(s24.count)],
    ["p50 latency", `${s24.p50_ms} ms`],
    ["p95 latency", `${s24.p95_ms} ms`],
    ["Spend (24h)", fmtCost(s24.total_cost_usd)],
    ["Projected monthly", fmtCost(s24.total_cost_usd * 30)],
    ["Error rate", `${(s24.error_rate * 100).toFixed(1)}%`],
  ];

  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <header className="flex items-baseline justify-between">
        <h1 className="text-2xl font-semibold">Dashboard</h1>
        <span className="text-xs text-neutral-500">
          {sAll.count} total calls logged
        </span>
      </header>

      <section className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {stats.map(([label, value]) => (
          <div
            key={label}
            className="rounded-lg border border-neutral-200 dark:border-neutral-800 p-4"
          >
            <div className="text-xs text-neutral-500">{label}</div>
            <div className="mt-1 text-lg font-medium tabular-nums">{value}</div>
          </div>
        ))}
      </section>

      <section className="mt-8">
        <h2 className="text-sm font-medium text-neutral-500">Recent calls</h2>
        {rows.length === 0 ? (
          <p className="mt-4 text-sm text-neutral-500">
            No calls yet. POST to <code>/api/proxy</code> with an OpenAI chat
            completion body to see logs here.
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs tabular-nums">
              <thead className="text-neutral-500">
                <tr>
                  <th className="py-2 pr-4 font-normal">Time</th>
                  <th className="py-2 pr-4 font-normal">Model</th>
                  <th className="py-2 pr-4 font-normal text-right">Latency</th>
                  <th className="py-2 pr-4 font-normal text-right">In tok</th>
                  <th className="py-2 pr-4 font-normal text-right">Out tok</th>
                  <th className="py-2 pr-4 font-normal text-right">Cost</th>
                  <th className="py-2 pr-4 font-normal">Error</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr
                    key={r.id}
                    className="border-t border-neutral-200 dark:border-neutral-800"
                  >
                    <td className="py-2 pr-4">{fmtTime(r.timestamp)}</td>
                    <td className="py-2 pr-4">{r.model}</td>
                    <td className="py-2 pr-4 text-right">{r.latency_ms} ms</td>
                    <td className="py-2 pr-4 text-right">{r.prompt_tokens}</td>
                    <td className="py-2 pr-4 text-right">{r.completion_tokens}</td>
                    <td className="py-2 pr-4 text-right">{fmtCost(r.cost_usd)}</td>
                    <td className="py-2 pr-4 text-red-600">{r.error ?? ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
