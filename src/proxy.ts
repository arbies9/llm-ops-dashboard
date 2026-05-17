/**
 * The proxy: callers send an OpenAI-shaped chat completion request, we
 * forward to the upstream provider, and return the response unchanged
 * along with a CallLog the route handler is expected to persist.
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

export type ProxyResult =
  | { ok: true; response: ProxyResponse; log: CallLog }
  | { ok: false; status: number; body: string; log: CallLog };

export async function proxyCompletion(
  req: ProxyRequest,
  opts: { route: string; upstream: string; apiKey: string }
): Promise<ProxyResult> {
  const start = performance.now();
  const baseLog = {
    timestamp: Date.now(),
    route: opts.route,
    model: req.model,
    cache_hit: false,
  };

  try {
    const r = await fetch(`${opts.upstream}/v1/chat/completions`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${opts.apiKey}`,
      },
      body: JSON.stringify(req),
    });
    const latency_ms = Math.round(performance.now() - start);

    if (!r.ok) {
      const body = await r.text();
      return {
        ok: false,
        status: r.status,
        body,
        log: {
          ...baseLog,
          latency_ms,
          prompt_tokens: 0,
          completion_tokens: 0,
          cost_usd: 0,
          error: `upstream ${r.status}`,
        },
      };
    }

    const response = (await r.json()) as ProxyResponse;
    return {
      ok: true,
      response,
      log: {
        ...baseLog,
        latency_ms,
        prompt_tokens: response.usage.prompt_tokens,
        completion_tokens: response.usage.completion_tokens,
        cost_usd: estimateCost(req.model, response.usage),
        error: null,
      },
    };
  } catch (e) {
    const latency_ms = Math.round(performance.now() - start);
    return {
      ok: false,
      status: 502,
      body: JSON.stringify({ error: "proxy_fetch_failed" }),
      log: {
        ...baseLog,
        latency_ms,
        prompt_tokens: 0,
        completion_tokens: 0,
        cost_usd: 0,
        error: e instanceof Error ? e.message : String(e),
      },
    };
  }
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
