import Link from "next/link";

export default function Home() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-16">
      <h1 className="text-2xl font-semibold">llm-ops-dashboard</h1>
      <p className="mt-2 text-neutral-600 dark:text-neutral-400">
        A tiny proxy in front of your LLM calls, with a dashboard that answers
        four questions: is it fast, cheap, cached, and reliable?
      </p>

      <div className="mt-8 space-y-4 text-sm">
        <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 p-4">
          <div className="font-medium">Proxy endpoint</div>
          <code className="text-xs">POST http://localhost:3000/api/proxy</code>
          <p className="mt-2 text-neutral-600 dark:text-neutral-400">
            Send OpenAI-shaped chat completion bodies. Set{" "}
            <code>OPENAI_API_KEY</code> in <code>.env.local</code>.
          </p>
        </div>

        <Link
          href="/dashboard"
          className="inline-block rounded-md bg-neutral-900 px-4 py-2 text-white dark:bg-white dark:text-neutral-900"
        >
          Open dashboard →
        </Link>
      </div>
    </main>
  );
}
