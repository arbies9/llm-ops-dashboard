# llm-ops-dashboard

> A tiny, opinionated dashboard for the things every LLM app eventually needs to measure: **latency, cost, cache hit rate, and error budget** — all behind a single proxy you drop in front of your model calls.

This is the kind of artifact you ship to convince leadership that an LLM feature is healthy (or that it isn't). It's deliberately minimal — it does the four things that matter and nothing else.

---

## Why this exists

Most teams ship an LLM feature, then spend the next quarter guessing why it feels slow or expensive. The fix isn't a new framework — it's a thin proxy that captures every call and a dashboard that answers four questions:

1. **Is it fast?** — p50 / p95 latency per route and per model
2. **Is it cheap?** — token cost per request, daily burn, projected monthly
3. **Is it cached?** — hit rate by route, savings from caching
4. **Is it reliable?** — error rate, retry rate, fallback rate

Everything else (traces, full observability, multi-tenant analytics) is in scope for a real vendor — not for this project.

---

## Architecture (planned)

```
┌─────────────┐     ┌──────────────────┐     ┌─────────────┐
│  Your app   │ ──▶ │   /api/proxy     │ ──▶ │  OpenAI /   │
└─────────────┘     │  (Next.js Route) │     │  Anthropic  │
                    └────────┬─────────┘     └─────────────┘
                             │
                             ▼
                    ┌──────────────────┐
                    │   SQLite (local) │
                    │   logs every     │
                    │   call: latency, │
                    │   tokens, cost,  │
                    │   cache_hit      │
                    └────────┬─────────┘
                             │
                             ▼
                    ┌──────────────────┐
                    │   /dashboard     │
                    │   (Next.js page) │
                    │   p50/p95, $$,   │
                    │   cache, errors  │
                    └──────────────────┘
```

**Stack:** Next.js 15 (App Router) · TypeScript · SQLite (better-sqlite3) · Tailwind for the dashboard UI.

**Why SQLite:** zero setup, fast enough for single-tenant ops work, and the schema is plain SQL so anyone can read it. Swappable later.

---

## Roadmap

- [ ] **v0.1** — proxy route accepts OpenAI-shaped chat completions, forwards, logs to SQLite
- [ ] **v0.2** — dashboard page with p50/p95 latency + spend chart per day
- [ ] **v0.3** — in-memory LRU cache keyed on hash(messages + model), with hit-rate metric
- [ ] **v0.4** — Anthropic format support, model-cost lookup table, weekly digest endpoint
- [ ] **v0.5** — alerting hook (Slack webhook) when p95 or daily spend exceeds threshold
- [ ] **v1.0** — Dockerfile, deploy guide, one-page case study with real numbers from a sample workload

---

## Non-goals

- Multi-tenant SaaS — this is meant to run next to one app.
- Replacing Helicone / Langfuse / Portkey at scale — use those when you outgrow this.
- Full distributed tracing — single proxy hop only.

---

## Local dev

> Coming with v0.1. The plan:

```bash
npm install
cp .env.example .env.local   # add OPENAI_API_KEY
npm run dev                  # proxy + dashboard on :3000
```

Then point your app at `http://localhost:3000/api/proxy` instead of `api.openai.com`.

---

## Status

Early scaffolding. Issues and PRs welcome once v0.1 lands.
