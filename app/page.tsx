import Link from "next/link";
import { recentCalls, summary } from "@/lib/db";

export const dynamic = "force-dynamic";

const since24h = () => Date.now() - 24 * 60 * 60 * 1000;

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
  });
}

function EnvStatus({ ready }: { ready: boolean }) {
  return (
    <span
      className={
        ready
          ? "rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-300"
          : "rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-700 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-300"
      }
    >
      {ready ? "Proxy ready" : "OPENAI_API_KEY missing"}
    </span>
  );
}

export default function Home() {
  const apiReady = Boolean(process.env.OPENAI_API_KEY);
  const s24 = summary(since24h());
  const recent = recentCalls(3);

  const stats = [
    { label: "Calls in 24h", value: String(s24.count), detail: "Logged by /api/proxy" },
    { label: "p95 latency", value: `${s24.p95_ms} ms`, detail: `p50 ${s24.p50_ms} ms` },
    { label: "Spend in 24h", value: fmtCost(s24.total_cost_usd), detail: "Based on upstream usage" },
    { label: "Error rate", value: fmtPercent(s24.error_rate), detail: `${fmtPercent(s24.cache_hit_rate)} cache hits` },
  ];

  return (
    <main className="min-h-screen overflow-x-hidden">
      <header className="border-b border-neutral-200 bg-white/80 dark:border-neutral-800 dark:bg-neutral-950/80">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          <Link href="/" className="text-sm font-semibold tracking-wide">
            llm-ops-dashboard
          </Link>
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:justify-end sm:gap-3">
            <EnvStatus ready={apiReady} />
            <Link
              href="/dashboard"
              className="rounded-md bg-neutral-900 px-3 py-2 text-sm font-medium text-white transition hover:bg-neutral-700 dark:bg-white dark:text-neutral-950 dark:hover:bg-neutral-200"
            >
              Dashboard
            </Link>
          </div>
        </div>
      </header>

      <section className="mx-auto grid w-full max-w-6xl gap-8 px-6 py-10 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="min-w-0">
          <p className="text-sm font-medium uppercase tracking-[0.18em] text-teal-700 dark:text-teal-300">
            Local LLM operations
          </p>
          <h1 className="mt-4 max-w-3xl text-3xl font-semibold leading-tight text-neutral-950 dark:text-white sm:text-5xl">
            A proxy that turns every model call into latency, spend, cache, and
            reliability metrics.
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-7 text-neutral-600 dark:text-neutral-300">
            Point your app at one OpenAI-compatible endpoint. The proxy forwards
            the request, logs a compact record to SQLite, and gives this
            dashboard enough context to answer whether the feature is healthy.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link
              href="/dashboard"
              className="rounded-md bg-neutral-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-neutral-700 dark:bg-white dark:text-neutral-950 dark:hover:bg-neutral-200"
            >
              Open dashboard
            </Link>
            <code className="rounded-md border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-700 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-200">
              POST /api/proxy
            </code>
          </div>
        </div>

        <div className="min-w-0 rounded-lg border border-neutral-200 bg-white p-5 shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 className="text-sm font-semibold">24h operational snapshot</h2>
              <p className="mt-1 text-sm text-neutral-500">
                Live from the local SQLite log.
              </p>
            </div>
            <span className="rounded-full bg-neutral-100 px-3 py-1 text-xs text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300">
              {recent.length ? "Active" : "No traffic yet"}
            </span>
          </div>
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {stats.map((stat) => (
              <div
                key={stat.label}
                className="rounded-md border border-neutral-200 p-4 dark:border-neutral-800"
              >
                <div className="text-xs text-neutral-500">{stat.label}</div>
                <div className="mt-2 text-2xl font-semibold tabular-nums">
                  {stat.value}
                </div>
                <div className="mt-1 text-xs text-neutral-500">{stat.detail}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="border-y border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900">
        <div className="mx-auto grid w-full max-w-6xl gap-4 px-6 py-7 md:grid-cols-5">
          {["Your app", "/api/proxy", "Provider", "SQLite log", "Dashboard"].map(
            (step, index) => (
              <div key={step} className="flex items-center gap-3 md:block">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-neutral-900 text-sm font-semibold text-white dark:bg-white dark:text-neutral-950">
                  {index + 1}
                </div>
                <div className="mt-0 md:mt-3">
                  <div className="text-sm font-medium">{step}</div>
                  <div className="mt-1 text-xs leading-5 text-neutral-500">
                    {index === 0 && "Sends OpenAI-shaped requests"}
                    {index === 1 && "Forwards calls and times them"}
                    {index === 2 && "Returns the response unchanged"}
                    {index === 3 && "Stores compact ops records"}
                    {index === 4 && "Shows health and cost signals"}
                  </div>
                </div>
              </div>
            )
          )}
        </div>
      </section>

      <section className="mx-auto grid w-full max-w-6xl gap-6 px-6 py-10 lg:grid-cols-[0.9fr_1.1fr]">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold">Try it with one request</h2>
          <p className="mt-2 text-sm leading-6 text-neutral-600 dark:text-neutral-300">
            Add an API key, run the dev server, then send a chat completion body
            to the local proxy instead of calling the provider directly.
          </p>
          <div className="mt-5 grid gap-3 text-sm">
            <div className="rounded-md border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
              <span className="font-medium">1. Configure</span>
              <code className="mt-2 block text-xs text-neutral-600 dark:text-neutral-300">
                cp .env.example .env.local
              </code>
            </div>
            <div className="rounded-md border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
              <span className="font-medium">2. Run</span>
              <code className="mt-2 block text-xs text-neutral-600 dark:text-neutral-300">
                npm run dev
              </code>
            </div>
            <div className="rounded-md border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
              <span className="font-medium">3. Inspect</span>
              <code className="mt-2 block text-xs text-neutral-600 dark:text-neutral-300">
                open http://localhost:3000/dashboard
              </code>
            </div>
          </div>
        </div>

        <div className="min-w-0 rounded-lg border border-neutral-200 bg-neutral-950 p-5 text-neutral-100 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-semibold">Proxy request</h2>
            <span className="rounded-full bg-teal-400/15 px-3 py-1 text-xs text-teal-200">
              OpenAI-compatible
            </span>
          </div>
          <pre className="mt-5 max-w-full overflow-x-auto text-xs leading-6 text-neutral-200">
            <code>{`curl http://localhost:3000/api/proxy \\
  -H "content-type: application/json" \\
  -d '{
    "model": "gpt-4o-mini",
    "messages": [
      { "role": "user", "content": "Say hello in one sentence." }
    ]
  }'`}</code>
          </pre>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-6 pb-12">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold">Latest proxy activity</h2>
            <p className="mt-1 text-sm text-neutral-500">
              The dashboard keeps payloads out of storage and logs only ops
              fields.
            </p>
          </div>
          <Link
            href="/dashboard"
            className="hidden rounded-md border border-neutral-200 px-3 py-2 text-sm font-medium transition hover:bg-neutral-100 dark:border-neutral-800 dark:hover:bg-neutral-900 sm:inline-block"
          >
            View all
          </Link>
        </div>

        {recent.length === 0 ? (
          <div className="mt-5 rounded-lg border border-dashed border-neutral-300 bg-white p-6 text-sm text-neutral-600 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300">
            No calls have been logged yet. Once the proxy receives a request,
            this area will show model, latency, token count, cost, and error
            status.
          </div>
        ) : (
          <div className="mt-5 overflow-hidden rounded-lg border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900">
            <table className="w-full text-left text-sm">
              <thead className="bg-neutral-100 text-xs uppercase tracking-wide text-neutral-500 dark:bg-neutral-950 dark:text-neutral-400">
                <tr>
                  <th className="px-4 py-3 font-medium">Time</th>
                  <th className="px-4 py-3 font-medium">Model</th>
                  <th className="px-4 py-3 font-medium text-right">Latency</th>
                  <th className="px-4 py-3 font-medium text-right">Cost</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((row) => (
                  <tr
                    key={row.id}
                    className="border-t border-neutral-200 dark:border-neutral-800"
                  >
                    <td className="px-4 py-3 text-neutral-600 dark:text-neutral-300">
                      {fmtTime(row.timestamp)}
                    </td>
                    <td className="px-4 py-3 font-medium">{row.model}</td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {row.latency_ms} ms
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {fmtCost(row.cost_usd)}
                    </td>
                    <td className="px-4 py-3">
                      {row.error ? (
                        <span className="rounded-full bg-red-50 px-2 py-1 text-xs font-medium text-red-700 dark:bg-red-950 dark:text-red-300">
                          Error
                        </span>
                      ) : (
                        <span className="rounded-full bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                          OK
                        </span>
                      )}
                    </td>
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
