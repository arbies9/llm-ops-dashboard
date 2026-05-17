/**
 * Sketch of the proxy interface. Not yet wired into a Next.js route.
 *
 * Goal: callers send an OpenAI-shaped chat completion request, we forward
 * to the upstream provider, log latency + tokens + cost to SQLite, and
 * return the response unchanged.
 */

export type ProxyRequest = {
  model: string;
  messages: Array<{ role: "system" | "user" | "assistant"; content: string }>;
  temperature?: number;
  max_tokens?: number;
};

export type ProxyResponse = {
  id: string;
  model: string;
  choices: Array<{ message: { role: string; content: string }; finish_reason: string }>;
  usage: { prompt_tokens: number; completion_tokens: number; total_tokens: number };
};

export type CallLog = {
  timestamp: number;
  route: string;
  model: string;
  latency_ms: number;
  prompt_tokens: number;
  completion_tokens: number;
  cost_usd: number;
  cache_hit: boolean;
  error: string | null;
};

export async function proxyCompletion(
  req: ProxyRequest,
  opts: { route: string; upstream: string; apiKey: string }
): Promise<{ response: ProxyResponse; log: CallLog }> {
  const start = performance.now();
  let error: string | null = null;
  let response: ProxyResponse | null = null;

  try {
    const r = await fetch(`${opts.upstream}/v1/chat/completions`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${opts.apiKey}`,
      },
      body: JSON.stringify(req),
    });
    if (!r.ok) throw new Error(`upstream ${r.status}`);
    response = (await r.json()) as ProxyResponse;
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
    throw e;
  } finally {
    const latency_ms = Math.round(performance.now() - start);
    // TODO: persist to SQLite (better-sqlite3) in the actual route handler
    const log: CallLog = {
      timestamp: Date.now(),
      route: opts.route,
      model: req.model,
      latency_ms,
      prompt_tokens: response?.usage.prompt_tokens ?? 0,
      completion_tokens: response?.usage.completion_tokens ?? 0,
      cost_usd: estimateCost(req.model, response?.usage),
      cache_hit: false,
      error,
    };
    // eslint-disable-next-line no-console
    console.log("[llm-ops]", log);
  }

  if (!response) throw new Error(error ?? "no response");
  return {
    response,
    log: {
      timestamp: Date.now(),
      route: opts.route,
      model: req.model,
      latency_ms: 0,
      prompt_tokens: response.usage.prompt_tokens,
      completion_tokens: response.usage.completion_tokens,
      cost_usd: estimateCost(req.model, response.usage),
      cache_hit: false,
      error: null,
    },
  };
}

// Placeholder — replace with a real lookup table per model family.
function estimateCost(model: string, usage?: ProxyResponse["usage"]): number {
  if (!usage) return 0;
  const rates: Record<string, { in: number; out: number }> = {
    "gpt-4o-mini": { in: 0.15 / 1e6, out: 0.6 / 1e6 },
    "gpt-4o":      { in: 2.5  / 1e6, out: 10  / 1e6 },
  };
  const r = rates[model] ?? { in: 0, out: 0 };
  return usage.prompt_tokens * r.in + usage.completion_tokens * r.out;
}
